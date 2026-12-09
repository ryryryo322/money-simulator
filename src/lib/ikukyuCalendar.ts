import { addDays, type IkukyuResult } from "@/lib/ikukyu";
import type { ApplicationBatch, MaternityTimeline } from "@/lib/ikukyuSchedule";
import { addBusinessDays, onOrNextBusinessDay } from "@/lib/jpHolidays";

/**
 * 月別受取見込みカレンダー。
 *
 * 「給付の対象期間」「申請できる時期」「実際の振込時期」は別の情報。
 * ここでは、申請できる日に勤務先がすぐ申請する標準ケースを仮定し、
 * 公式情報から受取月を言える分だけ月に載せる。言えない分は「受取時期が未確定」として別に集計し、月の合計には入れない。
 *
 * 公式情報で確認できたもの：
 *  - 協会けんぽ：審査の結果お支払い可能であれば、受付日から10営業日以内に支払う（出産手当金の申請書ページ）
 *  - 雇用保険（育児休業給付金・出生後休業支援給付金）：支給決定から振込まで概ね1週間程度（厚生労働省Q&A Q98）。
 *    申請から支給決定までの期間は公式に示されていない。
 *    民間の解説では「申請から支給決定まで2〜4週間＋決定から振込まで約1週間」とされることが多いため、
 *    中間の30日を「標準的な条件の仮定値」として初期値にする。これは公式の保証ではなく、利用者が変更できる仮定値として扱う。
 *    利用者が入力を空にしたときは、根拠がないものとして月を割り当てず、未確定にする。
 */

/** 育児休業給付金：申請から振込までの標準的な仮定値（日）。公式の保証ではない */
export const DEFAULT_CHILDCARE_PAY_DAYS = 30;
/** 目安の幅（日）。申請から支給決定まで2〜4週間＋決定から振込まで約1週間という民間の解説にもとづく。月が前後するかの注記だけに使う */
export const CHILDCARE_PAY_DAYS_RANGE = { min: 21, max: 35 } as const;

export type CalendarKind = "maternity" | "childcare" | "support";
export type Insurer = "kyokai" | "other";

export interface CalendarSettings {
  /** 加入している健康保険。協会けんぽのときだけ「10営業日以内」で受取月を推定する */
  insurer: Insurer;
  /** 育児休業給付金：申請から振込までの日数。null のときは根拠がないものとして月を割り当てない */
  childcarePayDays: number | null;
  /** childcarePayDays が初期値（標準的な仮定）のままか、利用者が設定した値か */
  childcarePayDaysIsDefault?: boolean;
}

export type BasisKind = "official-limit" | "default-assumption" | "user-setting";

export interface CalendarItem {
  id: string;
  kind: CalendarKind;
  label: string;
  amount: number;
  /** 申請できるようになる日（標準ケースではこの日に申請する） */
  applyFrom: string;
  /** 受取見込み月（YYYY-MM）。言えないときは null */
  payMonth: string | null;
  /** 受取月の根拠（payMonth があるとき） */
  basis: string | null;
  /** 根拠の種類：公式に確認できる上限 / 標準条件の仮定（初期値） / 利用者の設定 */
  basisKind: BasisKind | null;
  /** 標準条件の仮定のとき、日数が前後すると受取月が前後する可能性があるか */
  monthMayVary: boolean;
  /** 受取月を言えない理由（payMonth が null のとき） */
  unfixedReason: string | null;
  /** 概算（産休開始日の仮定など） */
  approximate: boolean;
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

/** 標準条件の仮定（申請から days 日）で、目安の幅（21〜35日）をとると受取月が前後するか */
export function childcareMonthMayVary(applyFrom: string, days: number): boolean {
  const months = new Set([
    monthKey(addDays(applyFrom, CHILDCARE_PAY_DAYS_RANGE.min)),
    monthKey(addDays(applyFrom, days)),
    monthKey(addDays(applyFrom, CHILDCARE_PAY_DAYS_RANGE.max)),
  ]);
  return months.size > 1;
}

function nextKey(key: string): string {
  const [y, m] = key.split("-").map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** 協会けんぽ：申請可能日に申請したとき、受付日から10営業日以内の支払いで受取月が1つに決まるか */
export function estimateKyokaiPayMonth(applyFrom: string): string | null {
  const months = new Set<string>([monthKey(applyFrom)]);
  for (const excludeYearEnd of [false, true]) {
    const options = { excludeYearEnd };
    const receipt = onOrNextBusinessDay(applyFrom, options);
    months.add(monthKey(receipt));
    months.add(monthKey(addBusinessDays(receipt, 10, options)));
  }
  return months.size === 1 ? [...months][0]! : null;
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
  const maternityParts = !maternity
    ? []
    : maternityMode === "lump"
      ? [{ id: "maternity-lump", label: "出産手当金（まとめて申請）", amount: maternity.lump.amount, applyFrom: maternity.lump.earliestApply }]
      : [
        ...(maternity.prenatal ? [{ id: "maternity-pre", label: "出産手当金（産前分）", amount: maternity.prenatal.amount, applyFrom: maternity.prenatal.earliestApply }] : []),
        ...(maternity.postnatal ? [{ id: "maternity-post", label: "出産手当金（産後分）", amount: maternity.postnatal.amount, applyFrom: maternity.postnatal.earliestApply }] : []),
      ];
  for (const part of maternityParts) {
    const estimated = settings.insurer === "kyokai" ? estimateKyokaiPayMonth(part.applyFrom) : null;
    items.push({
      id: part.id,
      kind: "maternity",
      label: part.label,
      amount: part.amount,
      applyFrom: part.applyFrom,
      payMonth: estimated,
      basis: estimated ? "協会けんぽの案内（審査後、受付日から10営業日以内に支払い）にもとづく目安" : null,
      basisKind: estimated ? "official-limit" as const : null,
      monthMayVary: false,
      unfixedReason: estimated
        ? null
        : settings.insurer === "kyokai"
          ? "受付から10営業日以内に支払うとされますが、月をまたぐ可能性があるため未確定です。"
          : "健康保険組合・共済などは処理期間が異なるため、受取時期は未確定です。",
      approximate: result.maternityLeaveStartAssumed,
    });
  }

  // --- 育児休業給付金・出生後休業支援給付金（2か月ごとの申請単位。支援給付金は同時申請） ---
  for (const batch of batches) {
    const days = settings.childcarePayDays;
    const payDate = days !== null ? addDays(batch.earliestApply, days) : null;
    const isDefault = settings.childcarePayDaysIsDefault === true;
    const common = {
      applyFrom: batch.earliestApply,
      payMonth: payDate ? monthKey(payDate) : null,
      basis: days === null
        ? null
        : isDefault
          ? `申請から振込まで${days}日と仮定（初期値。公式の保証ではありません）`
          : `設定した「申請から振込まで${days}日」にもとづく目安`,
      basisKind: days === null ? null : isDefault ? "default-assumption" as const : "user-setting" as const,
      monthMayVary: days !== null && isDefault ? childcareMonthMayVary(batch.earliestApply, days) : false,
      unfixedReason: days !== null ? null : "申請から振込までの日数が設定されていないため、受取時期は未確定です。",
      approximate: false,
    };
    items.push({ id: `childcare-${batch.number}`, kind: "childcare", label: `育児休業給付金（第${batch.number}回）`, amount: batch.childcareAmount, ...common });
    if (batch.supportAmount > 0) {
      items.push({ id: `support-${batch.number}`, kind: "support", label: "出生後休業支援給付金", amount: batch.supportAmount, ...common });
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
