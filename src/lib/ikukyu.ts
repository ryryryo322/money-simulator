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

/** 育児休業給付金の支給単位期間（育休開始日から暦の1か月ごと） */
export interface ChildcarePeriod {
  /** 1始まりの通し番号 */
  index: number;
  start: string;
  end: string;
  /** 暦の日数 */
  calendarDays: number;
  /** 給付額の計算に使う支給日数（原則30日。育休終了日を含む期間は終了日までの日数） */
  payDays: number;
  /** 支給日数のうち、給付率67%の日数（支給日数の通算180日まで） */
  days67: number;
  /** 支給日数のうち、給付率50%の日数（通算181日目以降） */
  days50: number;
  /** 育児休業給付金の額 */
  benefit: number;
  /** この期間に含まれる出生後休業支援給付金の対象日数 */
  supportDays: number;
  /** この期間の出生後休業支援給付金の額（対象外・未確定のときは0） */
  supportBenefit: number;
}

export interface IkukyuResult {
  maternityPeriodStart: string;
  maternityPeriodEnd: string;
  maternityPeriodDays: number;
  maternityLeaveDays: number;
  /** 出産手当金の計算に使った休業の最初の日・最後の日（法定の期間内に収めたもの） */
  maternityEffectiveStart: string;
  maternityEffectiveEnd: string;
  /** 出産日。実際の出産日が未入力・不正のときは出産予定日 */
  maternityBirthDate: string;
  /** maternityBirthDate が予定日で代用したものかどうか */
  maternityBirthDateIsExpected: boolean;
  /**
   * 出産日が予定日より早いのに産休開始日が未入力のため、予定日を基準にした産前休業の開始日で
   * 概算していることを示す。true の間は合計額を確定表示しない。
   */
  maternityLeaveStartAssumed: boolean;
  childcareLeaveStart: string;
  childcareLeaveEnd: string;
  childcareLeaveDays: number;
  maternityDailyBenefit: number;
  maternityBenefit: number;
  maternityReferenceMonthlyRemuneration: number;
  childcareDailyWage: number;
  /** 給付率67%の支給日数の合計 */
  childcareFirstPeriodDays: number;
  /** 給付率50%の支給日数の合計 */
  childcareAfterPeriodDays: number;
  childcareFirstBenefit: number;
  childcareAfterBenefit: number;
  childcareBenefit: number;
  childcarePeriods: ChildcarePeriod[];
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
/** 給付率67%が適用される支給日数の通算上限 */
const FIRST_CHILDCARE_BENEFIT_DAYS = 180;
/** 完全な支給単位期間（1か月）の支給日数 */
const CHILDCARE_FULL_PERIOD_PAY_DAYS = 30;
const SUPPORT_MAX_DAYS = 28;
const SUPPORT_PERIOD_WEEKS_FOR_BIRTHING_PARENT = 16;

function daysBetweenInclusive(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.floor((end - start) / 86_400_000) + 1;
}

/** 入力途中の「0002-01-15」や極端な年を、計算に使う日付として扱わないための範囲 */
const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const year = Number(date.slice(0, 4));
  if (year < MIN_YEAR || year > MAX_YEAR) return false;
  const timestamp = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date;
}

export function addDays(date: string, days: number): string {
  const timestamp = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(timestamp)) return date;
  return new Date(timestamp + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * 月を足す。応当日がない月は、その月の末日を応当日とみなす（例：5/31の翌月応当日は6/30）。
 * 常に基準日（育休開始日）から数えるため、1/31開始なら 2/28、3/31、4/30… となる。
 */
export function addMonthsClamped(date: string, months: number): string {
  if (!isValidDate(date)) return date;
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const index = (m - 1) + months;
  const year = y + Math.floor(index / 12);
  const month = ((index % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

/** 1円未満切り捨て（浮動小数点の誤差で1円ずれないよう、ごく小さな値を足してから切り捨てる） */
function floorYen(value: number): number {
  return Math.floor(value + 1e-7);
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

/**
 * 育児休業給付金の支給単位期間を作り、期間ごとの給付額を計算する。
 * - 期間は育休開始日から暦の1か月ごと（開始日の応当日〜翌月の応当日の前日）
 * - 支給日数は原則30日。育休終了日を含む期間は、その期間の開始日から終了日までの日数
 * - 給付率は、支給日数の通算180日までが67%、181日目以降が50%（1つの期間の途中で切り替わることもある）
 */
function buildChildcarePeriods(start: string, end: string, dailyWage: number): ChildcarePeriod[] {
  const periods: ChildcarePeriod[] = [];
  let cumulativePayDays = 0;
  for (let index = 0; index < 60; index += 1) {
    const periodStart = addMonthsClamped(start, index);
    const lastDayOfFullPeriod = addDays(addMonthsClamped(start, index + 1), -1);
    const isLast = end <= lastDayOfFullPeriod;
    const periodEnd = isLast ? end : lastDayOfFullPeriod;
    const calendarDays = daysBetweenInclusive(periodStart, periodEnd);
    const payDays = isLast ? calendarDays : CHILDCARE_FULL_PERIOD_PAY_DAYS;
    const days67 = Math.max(0, Math.min(payDays, FIRST_CHILDCARE_BENEFIT_DAYS - cumulativePayDays));
    const days50 = payDays - days67;
    cumulativePayDays += payDays;
    periods.push({
      index: index + 1,
      start: periodStart,
      end: periodEnd,
      calendarDays,
      payDays,
      days67,
      days50,
      benefit: floorYen((dailyWage * (67 * days67 + 50 * days50)) / 100),
      supportDays: 0,
      supportBenefit: 0,
    });
    if (isLast) break;
  }
  return periods;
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
  const maternityLeaveStartGiven = maternityLeaveStartIsValid && Boolean(inp.maternityLeaveStartDate);
  // 出産日が予定日より早く、産休の開始日が未入力のとき：
  // 法定の産前期間（出産日の42日前〜）の最初の日から休んだとは決められない。
  // 予定日を基準にした産前休業の開始日で概算し、合計は確定表示しない。
  const maternityLeaveStartAssumed = !maternityLeaveStartGiven
    && expectedDateIsValid && actualDateIsValid && actualDate < expectedDate;
  const defaultMaternityLeaveStart = maternityLeaveStartAssumed
    ? addDays(expectedDate, -(prenatalDays - 1))
    : maternityPeriodStart;
  const maternityLeaveStart = maternityLeaveStartGiven
    ? inp.maternityLeaveStartDate
    : defaultMaternityLeaveStart;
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
  const maternityEffectiveStart = maternityLeaveStart < maternityPeriodStart ? maternityPeriodStart : maternityLeaveStart;
  const maternityEffectiveEnd = maternityLeaveEnd > maternityPeriodEnd ? maternityPeriodEnd : maternityLeaveEnd;
  const maternityLeaveDays = daysBetweenInclusive(maternityEffectiveStart, maternityEffectiveEnd);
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
  const childcarePeriods = childcareLeaveDays > 0
    ? buildChildcarePeriods(childcareLeaveStart, childcareLeaveEnd, childcareDailyWage)
    : [];
  const childcareBenefit = childcarePeriods.reduce((sum, period) => sum + period.benefit, 0);
  const childcareFirstPeriodDays = childcarePeriods.reduce((sum, period) => sum + period.days67, 0);
  const childcareAfterPeriodDays = childcarePeriods.reduce((sum, period) => sum + period.days50, 0);
  const childcareFirstBenefit = childcarePeriods.reduce(
    (sum, period) => sum + floorYen((childcareDailyWage * 67 * period.days67) / 100),
    0,
  );
  const childcareAfterBenefit = childcareBenefit - childcareFirstBenefit;

  // 出生後休業支援給付金の対象期間：出生日・予定日の早い方から、遅い方を起算日として16週間を経過する日の翌日まで
  // （厚生労働省リーフレットの例：出生日10/5なら翌年1/25 = 出生日+112日）
  const supportPeriodStart = expectedDate < actualDate ? expectedDate : actualDate;
  const laterBirthDate = expectedDate > actualDate ? expectedDate : actualDate;
  const supportPeriodEnd = addDays(laterBirthDate, SUPPORT_PERIOD_WEEKS_FOR_BIRTHING_PARENT * 7);
  const supportWindowStart = effectiveChildcareStart > supportPeriodStart ? effectiveChildcareStart : supportPeriodStart;
  const supportDays = childcareLeaveDays === 0
    ? 0
    : Math.min(
      SUPPORT_MAX_DAYS,
      daysBetweenInclusive(
        supportWindowStart,
        childcareLeaveEnd < supportPeriodEnd ? childcareLeaveEnd : supportPeriodEnd,
      ),
    );
  const supportEligibility = periodIssue
    ? "unknown"
    : getSupportEligibility(actualBirthDateProvided, supportDays, inp);

  // 出生後休業支援給付金は、支給単位期間ごとに「賃金日額×その期間の対象日数×13%」で計算して合算する
  if (supportEligibility === "eligible" && supportDays > 0) {
    const supportWindowEnd = addDays(supportWindowStart, supportDays - 1);
    for (const period of childcarePeriods) {
      const overlapStart = period.start > supportWindowStart ? period.start : supportWindowStart;
      const overlapEnd = period.end < supportWindowEnd ? period.end : supportWindowEnd;
      period.supportDays = daysBetweenInclusive(overlapStart, overlapEnd);
      period.supportBenefit = floorYen((childcareDailyWage * 13 * period.supportDays) / 100);
    }
  }
  const supportBenefit = supportEligibility === "unknown"
    ? null
    : supportEligibility === "eligible"
      ? childcarePeriods.reduce((sum, period) => sum + period.supportBenefit, 0)
      : 0;
  const totalBenefit = supportBenefit === null
    || periodIssue !== null
    || !actualBirthDateProvided
    || maternityLeaveStartAssumed
    ? null
    : maternityBenefit + childcareBenefit + supportBenefit;

  return {
    maternityPeriodStart,
    maternityPeriodEnd,
    maternityPeriodDays,
    maternityLeaveDays: eligibleMaternityDays,
    maternityEffectiveStart,
    maternityEffectiveEnd,
    maternityBirthDate: actualDate,
    maternityBirthDateIsExpected: !actualDateIsValid,
    maternityLeaveStartAssumed,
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
    childcarePeriods,
    supportPeriodStart,
    supportPeriodEnd,
    supportEligibility,
    supportBenefit,
    supportDays,
    periodIssue,
    totalBenefit,
  };
}
