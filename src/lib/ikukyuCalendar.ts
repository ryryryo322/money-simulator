import { addDays, type ChildcarePeriod, type IkukyuResult } from "@/lib/ikukyu";
import type { ApplicationBatch, MaternityTimeline } from "@/lib/ikukyuSchedule";

/**
 * 受取スケジュール（月別・時系列）。
 *
 * 「給付の対象期間」「申請できる時期」「実際の振込時期」は別の情報。
 * 申請できる日に勤務先がすぐ申請する標準ケースを仮定し、「申請から振込まで○日」という仮定値で受取見込み月を決める。
 * この日数は公式に保証された期間ではなく、利用者が変更できる仮定値として扱う。
 * 利用者が日数を空にしたときは、根拠がないものとして月を割り当てず、未確定にする。
 *
 * 初期値の根拠（いずれも公式の保証ではない）：
 *  - 育児休業給付金・出生後休業支援給付金：公式に示されているのは、支給決定から振込まで概ね1週間程度（厚生労働省Q&A Q98）だけ。
 *    申請から支給決定までは民間の解説で2〜4週間とされることが多く、合わせた中間の30日を初期値にする。
 *  - 出産手当金：協会けんぽは、不備がなければ受付から10営業日以内（支部資料では2〜3週間前後）に支払うとしている。
 *    一方、勤務先の手続き・書類の不備・保険者によって、申請から振込まで1〜2か月程度かかることがあると民間の解説で言われるため、
 *    余裕を見て1〜2か月の中間の45日を初期値にする。
 */

/** 育児休業給付金：申請から振込までの標準的な仮定値（日） */
export const DEFAULT_CHILDCARE_PAY_DAYS = 30;
/** 目安の幅（日）。月が前後する可能性の注記だけに使う */
export const CHILDCARE_PAY_DAYS_RANGE = { min: 21, max: 35 } as const;
/** 出産手当金：申請から振込までの標準的な仮定値（日） */
export const DEFAULT_MATERNITY_PAY_DAYS = 45;
export const MATERNITY_PAY_DAYS_RANGE = { min: 30, max: 60 } as const;

export type CalendarKind = "maternity" | "childcare" | "support";
export type BasisKind = "default-assumption" | "user-setting";

export interface CalendarSettings {
  /** 出産手当金：申請から振込までの日数。null のときは根拠がないものとして月を割り当てない */
  maternityPayDays: number | null;
  maternityPayDaysIsDefault?: boolean;
  /** 育児休業給付金・出生後休業支援給付金：申請から振込までの日数。null のときは月を割り当てない */
  childcarePayDays: number | null;
  childcarePayDaysIsDefault?: boolean;
}

export interface CalendarPeriod {
  start: string;
  end: string;
  days: number;
}

export interface CalendarItem {
  id: string;
  kind: CalendarKind;
  label: string;
  amount: number;
  /** 給付の対象期間 */
  period: CalendarPeriod | null;
  /** 申請できるようになる日（標準ケースではこの日に申請する） */
  applyFrom: string;
  /** 受取見込み月（YYYY-MM）。言えないときは null */
  payMonth: string | null;
  /** 受取月の計算に使った、申請から振込までの日数 */
  payDays: number | null;
  basisKind: BasisKind | null;
  /** 標準条件の仮定のとき、日数が前後すると受取月が前後する可能性があるか */
  monthMayVary: boolean;
  /** 受取月を言えない理由（payMonth が null のとき） */
  unfixedReason: string | null;
  /** 概算（産休開始日の仮定など） */
  approximate: boolean;
  /** 出産手当金：日額と、産前休業開始・出産日・産後休業終了 */
  dailyBenefit?: number;
  milestones?: { leaveStart: string; birthDate: string; birthIsExpected: boolean; leaveEnd: string };
  /** 育児休業給付金：支給単位期間の内訳 */
  periods?: ChildcarePeriod[];
  /** 育児休業給付金の第1回のみ：申請期限の目安（育休開始日から4か月を経過する日の属する月の末日） */
  firstApplicationDeadline?: string | null;
  /** 出生後休業支援給付金：この回に含まれる対象日数 */
  supportDays?: number;
}

export interface CalendarMonth {
  key: string;
  year: number;
  month: number;
  /** 受取見込み月がこの月の給付（金額を月の合計に入れる） */
  assigned: CalendarItem[];
  /** この月に申請できるようになる給付のうち、受取月が未確定のもの（月の合計には入れない） */
  pending: CalendarItem[];
  total: number;
}

export interface ReceiptCalendar {
  months: CalendarMonth[];
  items: CalendarItem[];
  assignedTotal: number;
  unfixedTotal: number;
  grandTotal: number;
}

const monthKey = (date: string) => date.slice(0, 7);

function nextKey(key: string): string {
  const [y, m] = key.split("-").map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

function monthMayVaryWithin(applyFrom: string, days: number, range: { min: number; max: number }): boolean {
  const months = new Set([
    monthKey(addDays(applyFrom, range.min)),
    monthKey(addDays(applyFrom, days)),
    monthKey(addDays(applyFrom, range.max)),
  ]);
  return months.size > 1;
}

/** 標準条件の仮定（申請から days 日）で、目安の幅（21〜35日）をとると育休給付金の受取月が前後するか */
export function childcareMonthMayVary(applyFrom: string, days: number): boolean {
  return monthMayVaryWithin(applyFrom, days, CHILDCARE_PAY_DAYS_RANGE);
}

/** 標準条件の仮定（申請から days 日）で、目安の幅（30〜60日）をとると出産手当金の受取月が前後するか */
export function maternityMonthMayVary(applyFrom: string, days: number): boolean {
  return monthMayVaryWithin(applyFrom, days, MATERNITY_PAY_DAYS_RANGE);
}

function placement(applyFrom: string, days: number | null, isDefault: boolean, vary: (applyFrom: string, days: number) => boolean, reason: string) {
  return {
    payMonth: days !== null ? monthKey(addDays(applyFrom, days)) : null,
    payDays: days,
    basisKind: days === null ? null : isDefault ? ("default-assumption" as const) : ("user-setting" as const),
    monthMayVary: days !== null && isDefault ? vary(applyFrom, days) : false,
    unfixedReason: days !== null ? null : reason,
  };
}

export function buildReceiptCalendar(
  result: IkukyuResult,
  batches: ApplicationBatch[],
  maternity: MaternityTimeline | null,
  maternityMode: "lump" | "split",
  settings: CalendarSettings,
): ReceiptCalendar {
  const items: CalendarItem[] = [];

  // --- 出産手当金 ---
  if (maternity) {
    const milestones = {
      leaveStart: maternity.leaveStart,
      birthDate: maternity.birthDate,
      birthIsExpected: maternity.birthIsExpected,
      leaveEnd: maternity.leaveEnd,
    };
    const parts = maternityMode === "lump"
      ? [{ id: "maternity-lump", label: "出産手当金（まとめて申請）", part: maternity.lump }]
      : [
        ...(maternity.prenatal ? [{ id: "maternity-pre", label: "出産手当金（産前分）", part: maternity.prenatal }] : []),
        ...(maternity.postnatal ? [{ id: "maternity-post", label: "出産手当金（産後分）", part: maternity.postnatal }] : []),
      ];
    for (const { id, label, part } of parts) {
      items.push({
        id,
        kind: "maternity",
        label,
        amount: part.amount,
        period: { start: part.start, end: part.end, days: part.days },
        applyFrom: part.earliestApply,
        ...placement(
          part.earliestApply,
          settings.maternityPayDays,
          settings.maternityPayDaysIsDefault === true,
          maternityMonthMayVary,
          "申請から振込までの日数が設定されていないため、受取時期は未確定です。",
        ),
        approximate: result.maternityLeaveStartAssumed,
        dailyBenefit: result.maternityDailyBenefit,
        milestones,
      });
    }
  }

  // --- 育児休業給付金・出生後休業支援給付金（2か月ごとの申請単位。支援給付金は同時申請） ---
  const supportWindowStart = result.childcareLeaveStart > result.supportPeriodStart ? result.childcareLeaveStart : result.supportPeriodStart;
  const supportWindowEnd = result.supportDays > 0 ? addDays(supportWindowStart, result.supportDays - 1) : supportWindowStart;
  for (const batch of batches) {
    const common = {
      applyFrom: batch.earliestApply,
      ...placement(
        batch.earliestApply,
        settings.childcarePayDays,
        settings.childcarePayDaysIsDefault === true,
        childcareMonthMayVary,
        "申請から振込までの日数が設定されていないため、受取時期は未確定です。",
      ),
      approximate: false,
    };
    const calendarDays = batch.periods.reduce((sum, period) => sum + period.calendarDays, 0);
    items.push({
      id: `childcare-${batch.number}`,
      kind: "childcare",
      label: `育児休業給付金（第${batch.number}回）`,
      amount: batch.childcareAmount,
      period: { start: batch.start, end: batch.end, days: calendarDays },
      periods: batch.periods,
      firstApplicationDeadline: batch.firstApplicationDeadline,
      ...common,
    });
    if (batch.supportAmount > 0) {
      const overlapStart = batch.start > supportWindowStart ? batch.start : supportWindowStart;
      const overlapEnd = batch.end < supportWindowEnd ? batch.end : supportWindowEnd;
      items.push({
        id: `support-${batch.number}`,
        kind: "support",
        label: "出生後休業支援給付金",
        amount: batch.supportAmount,
        period: { start: overlapStart, end: overlapEnd, days: batch.supportDays },
        supportDays: batch.supportDays,
        ...common,
      });
    }
  }

  const keys = items.flatMap(item => [item.payMonth ?? monthKey(item.applyFrom), monthKey(item.applyFrom)]).sort();
  const first = keys[0];
  const last = keys[keys.length - 1];
  const months: CalendarMonth[] = [];
  if (first && last) {
    for (let key = first, guard = 0; key <= last && guard < 120; key = nextKey(key), guard += 1) {
      const [y, m] = key.split("-").map(Number) as [number, number];
      const assigned = items.filter(item => item.payMonth === key);
      const pending = items.filter(item => item.payMonth === null && monthKey(item.applyFrom) === key);
      months.push({ key, year: y, month: m, assigned, pending, total: assigned.reduce((sum, item) => sum + item.amount, 0) });
    }
  }
  const assignedTotal = items.filter(item => item.payMonth !== null).reduce((sum, item) => sum + item.amount, 0);
  const unfixedTotal = items.filter(item => item.payMonth === null).reduce((sum, item) => sum + item.amount, 0);
  return { months, items, assignedTotal, unfixedTotal, grandTotal: assignedTotal + unfixedTotal };
}
