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
