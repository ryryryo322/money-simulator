import { roundYen, safeNum } from "@/lib/formatter";
import type { BracketConfig, ChildBracketConfig, MunicipalityConfig } from "@/types/municipality";

export const KOKUHO_SHOTOKU_KOJO_YEN = 430_000;

export type HouseholdInsuranceStatus = "insured" | "former-insured" | "not-insured";

export interface KokuhoHouseholdMember {
  ageAtFiscalYearStart: number;
  ageAtIncomeYearEnd?: number;
  totalIncomeYen: number;
  insuranceStatus: HouseholdInsuranceStatus;
  salaryRevenueYen?: number;
  publicPensionRevenueYen?: number;
  publicPensionIncomeYen?: number;
}

export interface KokuhoReductionResult {
  rate: number;
  label: string;
  householdIncomeYen: number;
  insuredMemberCount: number;
  formerMemberCount: number;
  wageEarnerCount: number;
  thresholdYen: number;
  isSimplified: boolean;
}

export interface KokuhoBracketResult {
  label: string;
  incomeYen: number;
  perCapitaYen: number;
  perHouseholdYen: number;
  assetYen: number;
  rawYen: number;
  totalYen: number;
  reductionYen: number;
  capReductionYen: number;
  cappedByMax: boolean;
}

export interface MunicipalityKokuhoParams {
  householdMembers: KokuhoHouseholdMember[];
  municipality: MunicipalityConfig;
  householdInfoComplete?: boolean;
  assetValueYen?: number;
}

export interface SingleIncomeKokuhoParams {
  totalIncomeYen: number;
  age: number;
  insuredMemberCount: number;
  municipality: MunicipalityConfig;
  householdInfoComplete?: boolean;
}

export interface MunicipalityKokuhoResult {
  fiscalYear: number | null;
  shotokuBaseYen: number;
  reduction: KokuhoReductionResult;
  medical: KokuhoBracketResult;
  support: KokuhoBracketResult;
  care: KokuhoBracketResult | null;
  childSupport: KokuhoBracketResult | null;
  childSupportMissing: boolean;
  totalBeforeCapYen: number;
  totalYen: number;
  monthlyYen: number;
}

function getBasicDeductionYen(totalIncomeYen: number): number {
  if (totalIncomeYen <= 24_000_000) return 430_000;
  if (totalIncomeYen <= 24_500_000) return 290_000;
  if (totalIncomeYen <= 25_000_000) return 150_000;
  return 0;
}

function isWageEarner(member: KokuhoHouseholdMember): boolean {
  const salaryWageEarner = safeNum(member.salaryRevenueYen ?? 0) > 550_000;
  const ageAtYearEnd = member.ageAtIncomeYearEnd ?? member.ageAtFiscalYearStart;
  const pensionThreshold = ageAtYearEnd >= 65 ? 1_250_000 : 600_000;
  const pensionWageEarner = safeNum(member.publicPensionRevenueYen ?? 0) > pensionThreshold;
  return salaryWageEarner || pensionWageEarner;
}

function getReductionInfo(
  householdMembers: KokuhoHouseholdMember[],
  householdInfoComplete: boolean,
): KokuhoReductionResult {
  const insured = householdMembers.filter(member => member.insuranceStatus === "insured");
  const former = householdMembers.filter(member => member.insuranceStatus === "former-insured");
  const wageEarnerCount = insured.filter(isWageEarner).length;
  const eligibleMemberCount = insured.length + former.length;
  const householdIncomeYen = householdMembers.reduce((total, member) => {
    const totalIncomeYen = safeNum(member.totalIncomeYen);
    const pensionIncomeAdjustment =
      (member.ageAtIncomeYearEnd ?? member.ageAtFiscalYearStart) >= 65
        ? Math.min(safeNum(member.publicPensionIncomeYen ?? 0), 150_000)
        : 0;
    return total + Math.max(0, totalIncomeYen - pensionIncomeAdjustment);
  }, 0);

  const wageEarnerAdjustment = Math.max(0, wageEarnerCount - 1) * 100_000;
  const threshold7 = 430_000 + wageEarnerAdjustment;
  const threshold5 = 430_000 + 310_000 * eligibleMemberCount + wageEarnerAdjustment;
  const threshold2 = 430_000 + 570_000 * eligibleMemberCount + wageEarnerAdjustment;

  if (eligibleMemberCount > 0 && householdIncomeYen <= threshold7) {
    return {
      rate: 0.3,
      label: "7割軽減",
      householdIncomeYen,
      insuredMemberCount: insured.length,
      formerMemberCount: former.length,
      wageEarnerCount,
      thresholdYen: threshold7,
      isSimplified: !householdInfoComplete,
    };
  }
  if (eligibleMemberCount > 0 && householdIncomeYen <= threshold5) {
    return {
      rate: 0.5,
      label: "5割軽減",
      householdIncomeYen,
      insuredMemberCount: insured.length,
      formerMemberCount: former.length,
      wageEarnerCount,
      thresholdYen: threshold5,
      isSimplified: !householdInfoComplete,
    };
  }
  if (eligibleMemberCount > 0 && householdIncomeYen <= threshold2) {
    return {
      rate: 0.8,
      label: "2割軽減",
      householdIncomeYen,
      insuredMemberCount: insured.length,
      formerMemberCount: former.length,
      wageEarnerCount,
      thresholdYen: threshold2,
      isSimplified: !householdInfoComplete,
    };
  }
  return {
    rate: 1,
    label: "軽減なし",
    householdIncomeYen,
    insuredMemberCount: insured.length,
    formerMemberCount: former.length,
    wageEarnerCount,
    thresholdYen: threshold2,
    isSimplified: !householdInfoComplete,
  };
}

function calcBracket(
  label: string,
  bracket: BracketConfig,
  insuredMembers: KokuhoHouseholdMember[],
  reductionRate: number,
  assetValueYen: number,
  ageFilter: (member: KokuhoHouseholdMember) => boolean = () => true,
  underSixReduction = false,
): KokuhoBracketResult {
  const eligibleMembers = insuredMembers.filter(ageFilter);
  const incomeYen = roundYen(eligibleMembers.reduce((total, member) => {
    const income = safeNum(member.totalIncomeYen);
    const basis = Math.max(0, income - getBasicDeductionYen(income));
    return total + basis * bracket.incomeRate;
  }, 0));
  const perCapitaRawYen = roundYen(eligibleMembers.reduce(
    (total, member) => total + bracket.perCapitaYen,
    0,
  ));
  const perCapitaYen = roundYen(eligibleMembers.reduce((total, member) => {
    const childFactor = underSixReduction && member.ageAtFiscalYearStart < 6 ? 0.5 : 1;
    return total + bracket.perCapitaYen * reductionRate * childFactor;
  }, 0));
  const perHouseholdRawYen = eligibleMembers.length > 0 ? bracket.perHouseholdYen : 0;
  const perHouseholdYen = roundYen(perHouseholdRawYen * reductionRate);
  const assetYen = roundYen((bracket.assetRate ?? 0) * safeNum(assetValueYen));
  const rawYen = incomeYen + perCapitaYen + perHouseholdYen + assetYen;
  const totalYen = Math.min(rawYen, bracket.maxYen);
  const reductionYen =
    perCapitaRawYen + perHouseholdRawYen - perCapitaYen - perHouseholdYen;
  const capReductionYen = rawYen - totalYen;

  return {
    label,
    incomeYen,
    perCapitaYen,
    perHouseholdYen,
    assetYen,
    rawYen,
    totalYen,
    reductionYen: roundYen(reductionYen),
    capReductionYen: roundYen(capReductionYen),
    cappedByMax: capReductionYen > 0,
  };
}

function calcChildBracket(
  bracket: ChildBracketConfig,
  insuredMembers: KokuhoHouseholdMember[],
  reductionRate: number,
): KokuhoBracketResult {
  const adultMembers = insuredMembers.filter(member => member.ageAtFiscalYearStart >= 18);
  const incomeYen = roundYen(insuredMembers.reduce((total, member) => {
    const income = safeNum(member.totalIncomeYen);
    return total + Math.max(0, income - getBasicDeductionYen(income)) * bracket.incomeRate;
  }, 0));
  const perCapitaRawYen =
    bracket.perCapitaYen * insuredMembers.length
    + bracket.perCapitaAge18PlusYen * adultMembers.length;
  const perCapitaYen = roundYen(
    (bracket.perCapitaYen + bracket.perCapitaAge18PlusYen) * adultMembers.length * reductionRate,
  );
  const perHouseholdRawYen = insuredMembers.length > 0 ? bracket.perHouseholdYen : 0;
  const perHouseholdYen = roundYen(perHouseholdRawYen * reductionRate);
  const rawYen = incomeYen + perCapitaYen + perHouseholdYen;
  const totalYen = Math.min(rawYen, bracket.maxYen);
  const capReductionYen = rawYen - totalYen;

  return {
    label: "子ども・子育て支援金分",
    incomeYen,
    perCapitaYen,
    perHouseholdYen,
    assetYen: 0,
    rawYen,
    totalYen,
    reductionYen: roundYen(perCapitaRawYen + perHouseholdRawYen - perCapitaYen - perHouseholdYen),
    capReductionYen: roundYen(capReductionYen),
    cappedByMax: capReductionYen > 0,
  };
}

export function createSingleIncomeHousehold(
  totalIncomeYen: number,
  age: number,
  insuredMemberCount: number,
): KokuhoHouseholdMember[] {
  const count = Math.max(1, Math.floor(safeNum(insuredMemberCount)));
  return Array.from({ length: count }, (_, index) => ({
    ageAtFiscalYearStart: age,
    totalIncomeYen: index === 0 ? safeNum(totalIncomeYen) : 0,
    insuranceStatus: "insured",
  }));
}

export function calcKokuhoForSingleIncome(
  params: SingleIncomeKokuhoParams,
): MunicipalityKokuhoResult {
  return calcMunicipalityKokuho({
    householdMembers: createSingleIncomeHousehold(
      params.totalIncomeYen,
      params.age,
      params.insuredMemberCount,
    ),
    municipality: params.municipality,
    householdInfoComplete: params.householdInfoComplete,
  });
}

export function calcMunicipalityKokuho(
  params: MunicipalityKokuhoParams,
): MunicipalityKokuhoResult {
  const { householdMembers, municipality, householdInfoComplete = false, assetValueYen = 0 } = params;
  const insuredMembers = householdMembers.filter(member => member.insuranceStatus === "insured");
  const reduction = getReductionInfo(householdMembers, householdInfoComplete);
  const shotokuBaseYen = insuredMembers.reduce((total, member) => {
    const income = safeNum(member.totalIncomeYen);
    return total + Math.max(0, income - getBasicDeductionYen(income));
  }, 0);

  const medical = calcBracket(
    "医療分（基礎分）",
    municipality.medical,
    insuredMembers,
    reduction.rate,
    assetValueYen,
    () => true,
    true,
  );
  const support = calcBracket(
    "支援分（後期高齢者支援金等分）",
    municipality.support,
    insuredMembers,
    reduction.rate,
    assetValueYen,
    () => true,
    true,
  );
  const care = municipality.care
    ? calcBracket(
      "介護分（40〜64歳）",
      municipality.care,
      insuredMembers,
      reduction.rate,
      assetValueYen,
      member => member.ageAtFiscalYearStart >= 40 && member.ageAtFiscalYearStart <= 64,
      true,
    )
    : null;
  const childSupport = municipality.childSupport
    ? calcChildBracket(municipality.childSupport, insuredMembers, reduction.rate)
    : null;
  const totalBeforeCapYen =
    medical.rawYen + support.rawYen + (care?.rawYen ?? 0) + (childSupport?.rawYen ?? 0);
  const totalYen =
    medical.totalYen + support.totalYen + (care?.totalYen ?? 0) + (childSupport?.totalYen ?? 0);

  return {
    fiscalYear: municipality.fiscalYear,
    shotokuBaseYen: roundYen(shotokuBaseYen),
    reduction,
    medical,
    support,
    care,
    childSupport,
    childSupportMissing: municipality.childSupport === null,
    totalBeforeCapYen: roundYen(totalBeforeCapYen),
    totalYen: roundYen(totalYen),
    monthlyYen: roundYen(totalYen / 12),
  };
}
