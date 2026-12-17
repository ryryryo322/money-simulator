import { describe, expect, it } from "vitest";
import { calcSolo } from "@/features/micro-corp/calc";
import { computeFreelance } from "@/hooks/useIncomeSimulator";
import {
  calcMunicipalityKokuho,
  calcKokuhoForSingleIncome,
  createSingleIncomeHousehold,
} from "@/lib/insurance/kokuhoEngine";
import {
  resolveMunicipalityByCityName,
  resolveMunicipalityByCode,
  resolveMunicipalityByPrefecture,
} from "@/lib/insurance/kokuhoRates";

const fukuoka = resolveMunicipalityByCityName("福岡市").municipality;
const calculate = (incomeYen: number, age: number, members = 1) =>
  calcKokuhoForSingleIncome({
    totalIncomeYen: incomeYen,
    age,
    insuredMemberCount: members,
    municipality: fukuoka,
  });

describe("Fukuoka City FY2026 national health insurance", () => {
  it.each([
    [400, 30, 382_000],
    [400, 45, 493_088],
    [400, 65, 382_000],
  ])("calculates income %i万円 at age %i", (incomeMan, age, expectedYen) => {
    const result = calculate(incomeMan * 10_000, age);
    expect(result.totalYen).toBe(expectedYen);
    if (age >= 40 && age <= 64) expect(result.care?.totalYen).toBeGreaterThan(0);
    else expect(result.care?.totalYen ?? 0).toBe(0);
  });

  it("matches the official Fukuoka City FY2026 itemized calculation", () => {
    const result = calculate(4_000_000, 45);
    expect(result.shotokuBaseYen).toBe(3_570_000);
    expect(result.medical).toMatchObject({
      incomeYen: 199_206,
      perCapitaYen: 19_807,
      perHouseholdYen: 18_664,
      totalYen: 237_677,
    });
    expect(result.support).toMatchObject({
      incomeYen: 112_098,
      perCapitaYen: 10_441,
      perHouseholdYen: 9_838,
      totalYen: 132_377,
    });
    expect(result.care).toMatchObject({
      incomeYen: 93_177,
      perCapitaYen: 10_160,
      perHouseholdYen: 7_751,
      totalYen: 111_088,
    });
    expect(result.childSupport).toMatchObject({
      incomeYen: 9_996,
      perCapitaYen: 1_039,
      perHouseholdYen: 911,
      totalYen: 11_946,
    });
    expect(result.monthlyYen).toBe(41_091);
  });

  it.each([
    [2, 534_535],
    [3, 575_982],
  ])("adds member-based charges for %i insured members", (memberCount, expectedYen) => {
    const result = calculate(4_000_000, 45, memberCount);
    expect(result.totalYen).toBe(expectedYen);
    expect(result.medical.perCapitaYen).toBe(19_807 * memberCount);
    expect(result.support.perCapitaYen).toBe(10_441 * memberCount);
    expect(result.care?.perCapitaYen).toBe(10_160 * memberCount);
    expect(result.childSupport?.perCapitaYen).toBe(1_039 * memberCount);
  });

  it("calculates three members with only two eligible for the care portion", () => {
    const result = calcMunicipalityKokuho({
      householdMembers: [
        { ageAtFiscalYearStart: 45, totalIncomeYen: 4_000_000, insuranceStatus: "insured" },
        { ageAtFiscalYearStart: 35, totalIncomeYen: 0, insuranceStatus: "insured" },
        { ageAtFiscalYearStart: 45, totalIncomeYen: 0, insuranceStatus: "insured" },
      ],
      municipality: fukuoka,
    });

    expect(result.totalYen).toBe(565_822);
    expect(result.medical).toMatchObject({
      incomeYen: 199_206,
      perCapitaYen: 59_421,
      perHouseholdYen: 18_664,
      totalYen: 277_291,
    });
    expect(result.support).toMatchObject({
      incomeYen: 112_098,
      perCapitaYen: 31_323,
      perHouseholdYen: 9_838,
      totalYen: 153_259,
    });
    expect(result.care).toMatchObject({
      incomeYen: 93_177,
      perCapitaYen: 20_320,
      perHouseholdYen: 7_751,
      totalYen: 121_248,
    });
    expect(result.childSupport).toMatchObject({
      incomeYen: 9_996,
      perCapitaYen: 3_117,
      perHouseholdYen: 911,
      totalYen: 14_024,
    });
  });

  it.each([
    [0, 45, 23_582, "7割軽減"],
    [200, 45, 260_888, "軽減なし"],
    [800, 45, 912_000, "軽減なし"],
    [1_500, 45, 1_130_000, "軽減なし"],
  ])("calculates income %i万円 with the expected reduction and caps", (incomeMan, age, expectedYen, reduction) => {
    const result = calculate(incomeMan * 10_000, age);
    expect(result.totalYen).toBe(expectedYen);
    expect(result.reduction.label).toBe(reduction);
  });

  it("reports each bracket and applies each cap independently", () => {
    const result = calculate(15_000_000 * 10_000, 45);
    expect(result.medical.totalYen).toBe(670_000);
    expect(result.support.totalYen).toBe(260_000);
    expect(result.care?.totalYen).toBe(170_000);
    expect(result.childSupport?.totalYen).toBe(30_000);
    expect(result.totalBeforeCapYen).toBeGreaterThan(result.totalYen);
  });

  it("exempts minors from the child-support per-capita amount", () => {
    const result = calcKokuhoForSingleIncome({
      totalIncomeYen: 0,
      age: 17,
      insuredMemberCount: 1,
      municipality: fukuoka,
    });
    expect(result.childSupport?.perCapitaYen).toBe(0);
    expect(result.childSupport?.perHouseholdYen).toBe(273);
    expect(result.childSupport?.reductionYen).toBe(1_605);
  });

  it("includes the non-insured household member's income in reduction eligibility", () => {
    const result = calcMunicipalityKokuho({
      householdMembers: [
        { ageAtFiscalYearStart: 45, totalIncomeYen: 0, insuranceStatus: "insured" },
        { ageAtFiscalYearStart: 45, totalIncomeYen: 800_000, insuranceStatus: "not-insured" },
      ],
      municipality: fukuoka,
      householdInfoComplete: true,
    });
    expect(result.reduction.label).toBe("2割軽減");
  });

  it("uses the reduced basic deduction for high-income insured members", () => {
    const result = calculate(25_000_000, 45);
    expect(result.shotokuBaseYen).toBe(24_850_000);
  });

  it("uses the same current municipality configuration for all target-page resolution paths", () => {
    const fromIncome = resolveMunicipalityByCityName("福岡市").municipality;
    const fromMicroCorp = resolveMunicipalityByCode("fukuoka").municipality;
    const fromKokuhoPage = resolveMunicipalityByCode("fukuoka").municipality;
    const params = {
      totalIncomeYen: 4_000_000,
      age: 45,
      insuredMemberCount: 1,
    };

    expect(calcKokuhoForSingleIncome({ ...params, municipality: fromIncome }))
        .toEqual(calcKokuhoForSingleIncome({ ...params, municipality: fromMicroCorp }));
    expect(calcKokuhoForSingleIncome({ ...params, municipality: fromIncome }))
      .toEqual(calcKokuhoForSingleIncome({ ...params, municipality: fromKokuhoPage }));
  });

  it("uses the shared 2026 engine from the micro-corp calculator", () => {
    const result = calcSolo({
      revenue: 465,
      expense: 0,
      blueReturn: "65",
      shokibo: 0,
      ideco: 0,
      age: 45,
      hasSpouse: false,
      dependents: 0,
      hasBizTax: false,
      prefecture: "福岡県",
      kokuhoMunicipalityCode: "fukuoka",
    });
    expect(result.kokuho).toBe(49.3);
    expect(result.kokuhoIryo).toBe(23.8);
    expect(result.kokuhoShien).toBe(13.2);
    expect(result.kokuhoKaigo).toBe(11.1);
    expect(result.kokuhoChildSupport).toBe(1.2);
  });

  it("uses the same exact amounts from the income simulator", () => {
    const result = computeFreelance({
      revenue: 465,
      expense: 0,
      blueReturn: "65",
      shokibo: 0,
      ideco: 0,
      dependents: 0,
      hasSpouse: false,
      hasBizTax: false,
      isTaxable: false,
      age: 45,
      members: 1,
      kokuhoCity: "福岡市",
      manualIryoRate: 8,
      manualShienRate: 2.7,
      manualKaigoRate: 2.2,
      manualIryoKintou: 25_000,
      manualShienKintou: 8_000,
      manualKaigoKintou: 11_000,
      manualHeitou: 20_000,
    });
    expect(result.kokuho * 10_000).toBe(493_088);
    expect(result.kokuhoIryo * 10_000).toBe(237_677);
    expect(result.kokuhoShien * 10_000).toBe(132_377);
    expect(result.kokuhoKaigo * 10_000).toBe(111_088);
    expect(result.kokuhoChildSupport * 10_000).toBeCloseTo(11_946, 8);
  });

  it("uses a clearly identified legacy prefecture rate only when no municipality was selected", () => {
    const resolved = resolveMunicipalityByPrefecture("福岡県");
    expect(resolved.municipality.fiscalYear).toBe(2024);
    expect(resolved.usesLegacyData).toBe(true);
  });

  it("assigns the declared income only to the representative member", () => {
    const members = createSingleIncomeHousehold(4_000_000, 45, 3);
    expect(members.map(member => member.totalIncomeYen)).toEqual([4_000_000, 0, 0]);
  });
});
