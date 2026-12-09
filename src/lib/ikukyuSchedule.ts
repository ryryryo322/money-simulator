import { addDays, addMonthsClamped, type ChildcarePeriod, type IkukyuResult } from "@/lib/ikukyu";

/**
 * 申請スケジュール用の表示専用ヘルパー。
 * 金額の計算は calcIkukyu() が支給単位期間ごとに行う。ここではそれを2か月ごと（2つの支給単位期間）の
 * 申請単位にまとめ、申請時期の目安日を求めるだけで、金額の再計算や日割りはしない。
 * まとめた金額が calcIkukyu() の結果と1円でもずれた場合は null を返し、画面側で申請スケジュールを隠す。
 */

export type BenefitKind = "maternity" | "childcare" | "support";

export interface BenefitSpan {
  kind: BenefitKind;
  start: string;
  end: string;
  days: number;
  amount: number;
}

export interface ApplicationBatch {
  /** 第何回か（1始まり） */
  number: number;
  start: string;
  end: string;
  periods: ChildcarePeriod[];
  childcareAmount: number;
  supportAmount: number;
  supportDays: number;
  total: number;
  /** 申請できるようになる日の目安（この回の対象期間が終わった翌日） */
  earliestApply: string;
  /** 初回のみ：申請期限の目安（育休開始日から4か月を経過する日の属する月の末日） */
  firstApplicationDeadline: string | null;
}

export interface IkukyuSchedule {
  batches: ApplicationBatch[];
  spans: Record<BenefitKind, BenefitSpan | null>;
}

const PERIODS_PER_APPLICATION = 2;

function endOfMonth(date: string): string {
  const [y, m] = date.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

export function buildIkukyuSchedule(result: IkukyuResult): IkukyuSchedule | null {
  const spans: IkukyuSchedule["spans"] = { maternity: null, childcare: null, support: null };

  if (result.maternityBenefit > 0 && result.maternityLeaveDays > 0) {
    spans.maternity = {
      kind: "maternity",
      start: result.maternityEffectiveStart,
      end: result.maternityEffectiveEnd,
      days: result.maternityLeaveDays,
      amount: result.maternityBenefit,
    };
  }

  const periods = result.periodIssue ? [] : result.childcarePeriods;
  const batches: ApplicationBatch[] = [];
  for (let i = 0; i < periods.length; i += PERIODS_PER_APPLICATION) {
    const group = periods.slice(i, i + PERIODS_PER_APPLICATION);
    const first = group[0];
    const last = group[group.length - 1];
    if (!first || !last) continue;
    const childcareAmount = group.reduce((sum, period) => sum + period.benefit, 0);
    const supportAmount = group.reduce((sum, period) => sum + period.supportBenefit, 0);
    batches.push({
      number: batches.length + 1,
      start: first.start,
      end: last.end,
      periods: group,
      childcareAmount,
      supportAmount,
      supportDays: group.reduce((sum, period) => sum + period.supportDays, 0),
      total: childcareAmount + supportAmount,
      earliestApply: addDays(last.end, 1),
      firstApplicationDeadline: batches.length === 0
        ? endOfMonth(addDays(addMonthsClamped(first.start, 4), -1))
        : null,
    });
  }

  const firstPeriod = periods[0];
  const lastPeriod = periods[periods.length - 1];
  if (firstPeriod && lastPeriod) {
    spans.childcare = {
      kind: "childcare",
      start: firstPeriod.start,
      end: lastPeriod.end,
      days: result.childcareLeaveDays,
      amount: result.childcareBenefit,
    };
  }

  const supportPeriods = periods.filter(period => period.supportDays > 0);
  const firstSupport = supportPeriods[0];
  if (result.supportEligibility === "eligible" && firstSupport && result.supportDays > 0) {
    const start = result.childcareLeaveStart > result.supportPeriodStart
      ? result.childcareLeaveStart
      : result.supportPeriodStart;
    spans.support = {
      kind: "support",
      start,
      end: addDays(start, result.supportDays - 1),
      days: result.supportDays,
      amount: result.supportBenefit ?? 0,
    };
  }

  // --- 検算：申請単位の合計が calcIkukyu の結果と一致しなければ、申請スケジュールは出さない ---
  const sumChildcare = batches.reduce((sum, batch) => sum + batch.childcareAmount, 0);
  const sumSupport = batches.reduce((sum, batch) => sum + batch.supportAmount, 0);
  if (sumChildcare !== (result.periodIssue ? 0 : result.childcareBenefit)) return null;
  if (sumSupport !== (result.supportEligibility === "eligible" ? (result.supportBenefit ?? 0) : 0)) return null;
  const payDays = periods.reduce((sum, period) => sum + period.payDays, 0);
  if (payDays !== (result.periodIssue ? 0 : result.childcareFirstPeriodDays + result.childcareAfterPeriodDays)) return null;

  return { batches, spans };
}

/* ------------------------------------------------------------------ */
/* 出産手当金の受給スケジュール                                          */
/* ------------------------------------------------------------------ */

export interface MaternityPart {
  start: string;
  end: string;
  days: number;
  amount: number;
  /** 申請できるようになる日の目安（この対象期間が終わった翌日） */
  earliestApply: string;
}

export interface MaternityTimeline {
  /** 産前休業開始（計算に使った休業の最初の日） */
  leaveStart: string;
  /** 出産日（未入力のときは予定日） */
  birthDate: string;
  birthIsExpected: boolean;
  /** 産後休業終了（計算に使った休業の最後の日） */
  leaveEnd: string;
  /** まとめて申請する場合：産前・産後の全期間が終わった後に1回で申請 */
  lump: MaternityPart;
  /** 分けて申請する場合：出産日までの分（出産日は産前に含まれる） */
  prenatal: MaternityPart | null;
  /** 分けて申請する場合：出産日の翌日からの分 */
  postnatal: MaternityPart | null;
  /** 給与が出た日があり、産前・産後への配分が日数比例の概算になっている */
  splitIsApproximate: boolean;
}

/**
 * 出産手当金の申請・受給スケジュール用の日付と金額を作る。
 * 金額は calcIkukyu() の出産手当金の額を、産前（出産日まで）と産後（出産日の翌日から）に分けるだけで、
 * 計算式は変えない。給与が出た日がない場合は日額×日数で分け、合計は必ず元の額と一致する。
 * 分けた結果が元の額・日数と一致しない場合は null を返す。
 */
export function buildMaternityTimeline(result: IkukyuResult, salaryPaidDays: number): MaternityTimeline | null {
  const total = result.maternityBenefit;
  if (total <= 0 || result.maternityLeaveDays <= 0) return null;
  const start = result.maternityEffectiveStart;
  const end = result.maternityEffectiveEnd;
  const birth = result.maternityBirthDate;
  if (!start || !end || !birth || end < start) return null;

  const dayCount = (a: string, b: string) => (b < a ? 0 : Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000) + 1);
  const prenatalEnd = end < birth ? end : birth;
  const postnatalStart = start > addDays(birth, 1) ? start : addDays(birth, 1);
  const prenatalDays = dayCount(start, prenatalEnd);
  const postnatalDays = dayCount(postnatalStart, end);
  if (prenatalDays + postnatalDays !== result.maternityLeaveDays) return null;

  const splitIsApproximate = salaryPaidDays > 0;
  const prenatalAmount = splitIsApproximate
    ? Math.round((total * prenatalDays) / result.maternityLeaveDays)
    : result.maternityDailyBenefit * prenatalDays;
  const postnatalAmount = total - prenatalAmount;
  if (!splitIsApproximate && postnatalAmount !== result.maternityDailyBenefit * postnatalDays) return null;

  return {
    leaveStart: start,
    birthDate: birth,
    birthIsExpected: result.maternityBirthDateIsExpected,
    leaveEnd: end,
    lump: { start, end, days: result.maternityLeaveDays, amount: total, earliestApply: addDays(end, 1) },
    prenatal: prenatalDays > 0
      ? { start, end: prenatalEnd, days: prenatalDays, amount: prenatalAmount, earliestApply: addDays(prenatalEnd, 1) }
      : null,
    postnatal: postnatalDays > 0
      ? { start: postnatalStart, end, days: postnatalDays, amount: postnatalAmount, earliestApply: addDays(end, 1) }
      : null,
    splitIsApproximate,
  };
}
