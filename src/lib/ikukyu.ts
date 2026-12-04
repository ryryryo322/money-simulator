export type EligibilityAnswer = "yes" | "no" | "unknown";

export interface IkukyuInputs {
  healthInsured: boolean;
  standardRemunerationAverage: number;
  standardRemunerationMonths: number;
  expectedBirthDate: string;
  actualBirthDate: string;
  multiplePregnancy: boolean;
  maternityLeaveStartDate: string;
  maternityLeaveEndDate: string;
  salaryPaidDays: number;
  salaryPerPaidDay: number;
  childcareAverageMonthlyWage: number;
  childcareLeaveDays: number;
  childcareLeaveStartDate: string;
  spouseLeaveEligible: EligibilityAnswer;
  spouseRequirementException: EligibilityAnswer;
}

export interface IkukyuResult {
  maternityPeriodStart: string;
  maternityPeriodEnd: string;
  maternityPeriodDays: number;
  maternityLeaveDays: number;
  childcareLeaveStart: string;
  childcareLeaveEnd: string;
  childcareLeaveDays: number;
  maternityDailyBenefit: number;
  maternityBenefit: number;
  maternityReferenceMonthlyRemuneration: number;
  childcareDailyWage: number;
  childcareFirstPeriodDays: number;
  childcareAfterPeriodDays: number;
  childcareFirstBenefit: number;
  childcareAfterBenefit: number;
  childcareBenefit: number;
  supportPeriodStart: string;
  supportPeriodEnd: string;
  supportEligibility: "eligible" | "ineligible" | "unknown";
  supportBenefit: number | null;
  supportDays: number;
  periodIssue: string | null;
  totalBenefit: number | null;
}

const MATERNITY_REFERENCE_CAP = 320_000;
const BENEFIT_WAGE_MIN_DAILY = 3_203;
const BENEFIT_WAGE_MAX_DAILY = 16_540;
const MATERNITY_PRENATAL_DAYS = 42;
const MULTIPLE_PRENATAL_DAYS = 98;
const MATERNITY_POSTNATAL_DAYS = 56;
const FIRST_CHILDCARE_BENEFIT_DAYS = 180;
const SUPPORT_MAX_DAYS = 28;
const SUPPORT_PERIOD_WEEKS_FOR_BIRTHING_PARENT = 16;

function daysBetweenInclusive(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.floor((end - start) / 86_400_000) + 1;
}

function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const timestamp = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date;
}

function addDays(date: string, days: number): string {
  const timestamp = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(timestamp)) return date;
  return new Date(timestamp + days * 86_400_000).toISOString().slice(0, 10);
}

function getSupportEligibility(
  actualBirthDateProvided: boolean,
  supportDays: number,
  inp: IkukyuInputs,
): IkukyuResult["supportEligibility"] {
  if (inp.childcareLeaveDays <= 0) return "ineligible";
  if (!actualBirthDateProvided) return "unknown";
  if (supportDays < 14) return "ineligible";
  if (inp.spouseLeaveEligible === "yes" || inp.spouseRequirementException === "yes") return "eligible";
  if (inp.spouseLeaveEligible === "no" && inp.spouseRequirementException === "no") return "ineligible";
  return "unknown";
}

function cappedBenefitWage(dailyWage: number): number {
  return Math.min(Math.max(dailyWage, BENEFIT_WAGE_MIN_DAILY), BENEFIT_WAGE_MAX_DAILY);
}

function calculateBenefitByPaymentPeriods(dailyWage: number, rate: number, days: number): number {
  let remainingDays = days;
  let total = 0;
  while (remainingDays > 0) {
    const periodDays = Math.min(30, remainingDays);
    total += Math.floor(dailyWage * rate * periodDays);
    remainingDays -= periodDays;
  }
  return total;
}

export function calcIkukyu(inp: IkukyuInputs): IkukyuResult {
  const expectedDateIsValid = isValidDate(inp.expectedBirthDate);
  const actualBirthDateProvided = Boolean(inp.actualBirthDate);
  const actualDateIsValid = actualBirthDateProvided && isValidDate(inp.actualBirthDate);
  const expectedDate = expectedDateIsValid ? inp.expectedBirthDate : "";
  const actualDate = actualDateIsValid ? inp.actualBirthDate : expectedDate;
  const prenatalDays = inp.multiplePregnancy ? MULTIPLE_PRENATAL_DAYS : MATERNITY_PRENATAL_DAYS;
  const prenatalReferenceDate = actualDate < expectedDate ? actualDate : expectedDate;
  const maternityPeriodStart = addDays(prenatalReferenceDate, -(prenatalDays - 1));
  const maternityPeriodEnd = addDays(actualDate, MATERNITY_POSTNATAL_DAYS);
  const maternityPeriodDays = daysBetweenInclusive(maternityPeriodStart, maternityPeriodEnd);
  const maternityLeaveStartIsValid = !inp.maternityLeaveStartDate || isValidDate(inp.maternityLeaveStartDate);
  const maternityLeaveEndIsValid = !inp.maternityLeaveEndDate || isValidDate(inp.maternityLeaveEndDate);
  const childcareLeaveStartIsValid = !inp.childcareLeaveStartDate || isValidDate(inp.childcareLeaveStartDate);
  let periodIssue: string | null = null;
  if (!expectedDateIsValid || (actualBirthDateProvided && !actualDateIsValid)
    || !maternityLeaveStartIsValid || !maternityLeaveEndIsValid || !childcareLeaveStartIsValid) {
    periodIssue = "日付の入力を確認できないため、休業給付の合計は未確定です。日付を確認してください。";
  }
  const maternityLeaveStart = maternityLeaveStartIsValid && inp.maternityLeaveStartDate
    ? inp.maternityLeaveStartDate
    : maternityPeriodStart;
  const maternityLeaveEnd = maternityLeaveEndIsValid && inp.maternityLeaveEndDate
    ? inp.maternityLeaveEndDate
    : maternityPeriodEnd;
  if (!periodIssue && inp.maternityLeaveStartDate && inp.maternityLeaveEndDate
    && maternityLeaveEnd < maternityLeaveStart) {
    periodIssue = "産休終了日は産休開始日以降の日付を入力してください。";
  }
  if (!periodIssue && actualBirthDateProvided && inp.maternityLeaveEndDate
    && maternityLeaveEnd !== maternityPeriodEnd) {
    periodIssue = "入力した産休終了日が出産日から計算した産後休業終了日と異なります。例外の扱いを確認できないため、育児休業給付の日数・金額は未確定です。";
  }
  const maternityLeaveDays = daysBetweenInclusive(
    maternityLeaveStart < maternityPeriodStart ? maternityPeriodStart : maternityLeaveStart,
    maternityLeaveEnd > maternityPeriodEnd ? maternityPeriodEnd : maternityLeaveEnd,
  );
  const eligibleMaternityDays = Math.max(0, maternityLeaveDays);

  const referenceMonthlyRemuneration = inp.standardRemunerationMonths < 12
    ? Math.min(inp.standardRemunerationAverage, MATERNITY_REFERENCE_CAP)
    : inp.standardRemunerationAverage;
  const roundedDailyRemuneration = Math.round(referenceMonthlyRemuneration / 30 / 10) * 10;
  const maternityDailyBenefit = Math.round(roundedDailyRemuneration * 2 / 3);
  const salaryPaidDays = Math.min(Math.max(0, inp.salaryPaidDays), eligibleMaternityDays);
  const unpaidMaternityDays = eligibleMaternityDays - salaryPaidDays;
  const maternityBenefit = inp.healthInsured
    ? Math.round(
      maternityDailyBenefit * unpaidMaternityDays
      + Math.max(0, maternityDailyBenefit - inp.salaryPerPaidDay) * salaryPaidDays
    )
    : 0;

  const childcareDays = Math.min(Math.max(0, inp.childcareLeaveDays), 730);
  const childcareDailyWage = cappedBenefitWage(inp.childcareAverageMonthlyWage / 30);
  const latestMaternityLeaveEnd = maternityLeaveEnd > maternityPeriodEnd
    ? maternityLeaveEnd
    : maternityPeriodEnd;
  const minimumChildcareLeaveStart = addDays(latestMaternityLeaveEnd, 1);
  const childcareLeaveStart = childcareLeaveStartIsValid && inp.childcareLeaveStartDate
    ? inp.childcareLeaveStartDate
    : minimumChildcareLeaveStart;
  if (!periodIssue && childcareDays > 0 && childcareLeaveStart < minimumChildcareLeaveStart) {
    periodIssue = "育児休業開始日が産後休業の計算期間または入力された産休期間と重なっています。例外を含む制度上の扱いを確認できないため、育児休業給付の日数・金額は未確定です。";
  }
  const childcareLeaveEnd = addDays(childcareLeaveStart, Math.max(0, childcareDays - 1));
  const effectiveChildcareStart = childcareLeaveStart;
  const childcareLeaveDays = periodIssue || childcareDays === 0
    ? 0
    : Math.max(0, daysBetweenInclusive(childcareLeaveStart, childcareLeaveEnd));
  const childcareFirstPeriodDays = Math.min(childcareLeaveDays, FIRST_CHILDCARE_BENEFIT_DAYS);
  const childcareAfterPeriodDays = Math.max(0, childcareLeaveDays - FIRST_CHILDCARE_BENEFIT_DAYS);
  const childcareFirstBenefit = calculateBenefitByPaymentPeriods(childcareDailyWage, 0.67, childcareFirstPeriodDays);
  const childcareAfterBenefit = calculateBenefitByPaymentPeriods(childcareDailyWage, 0.5, childcareAfterPeriodDays);
  const childcareBenefit = childcareFirstBenefit + childcareAfterBenefit;

  const supportPeriodStart = expectedDate < actualDate ? expectedDate : actualDate;
  const laterBirthDate = expectedDate > actualDate ? expectedDate : actualDate;
  const supportPeriodEnd = addDays(laterBirthDate, SUPPORT_PERIOD_WEEKS_FOR_BIRTHING_PARENT * 7 + 1);
  const supportDays = childcareLeaveDays === 0
    ? 0
    : Math.min(
      SUPPORT_MAX_DAYS,
      daysBetweenInclusive(
        effectiveChildcareStart > supportPeriodStart ? effectiveChildcareStart : supportPeriodStart,
        childcareLeaveEnd < supportPeriodEnd ? childcareLeaveEnd : supportPeriodEnd,
      ),
    );
  const supportEligibility = periodIssue
    ? "unknown"
    : getSupportEligibility(actualBirthDateProvided, supportDays, inp);
  const supportBenefit = supportEligibility === "unknown"
    ? null
    : supportEligibility === "eligible"
      ? Math.floor(childcareDailyWage * 0.13 * supportDays)
      : 0;
  const totalBenefit = supportBenefit === null
    || periodIssue !== null
    || !actualBirthDateProvided
    ? null
    : maternityBenefit + childcareBenefit + supportBenefit;

  return {
    maternityPeriodStart,
    maternityPeriodEnd,
    maternityPeriodDays,
    maternityLeaveDays: eligibleMaternityDays,
    childcareLeaveStart: effectiveChildcareStart,
    childcareLeaveEnd,
    childcareLeaveDays,
    maternityDailyBenefit,
    maternityBenefit,
    maternityReferenceMonthlyRemuneration: referenceMonthlyRemuneration,
    childcareDailyWage,
    childcareFirstPeriodDays,
    childcareAfterPeriodDays,
    childcareFirstBenefit,
    childcareAfterBenefit,
    childcareBenefit,
    supportPeriodStart,
    supportPeriodEnd,
    supportEligibility,
    supportBenefit,
    supportDays,
    periodIssue,
    totalBenefit,
  };
}
