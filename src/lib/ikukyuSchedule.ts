import type { IkukyuInputs, IkukyuResult } from "@/lib/ikukyu";

/**
 * 月別スケジュール用の表示専用ヘルパー。
 * 金額は calcIkukyu() の結果を「月ごとに按分して並べ替える」だけで、制度計算は行わない。
 * 月別の合計が calcIkukyu() の結果と1円でもずれた場合は null を返し、画面側で月別表示を隠す。
 */

export type BenefitKind = "maternity" | "childcare" | "support";

export interface ScheduleRow {
  kind: BenefitKind;
  /** その月で対象になる最初の日 (YYYY-MM-DD) */
  start: string;
  /** その月で対象になる最後の日 (YYYY-MM-DD) */
  end: string;
  days: number;
  amount: number;
  detail: string;
}

export interface ScheduleMonth {
  key: string; // YYYY-MM
  year: number;
  month: number;
  rows: ScheduleRow[];
  total: number;
  cumulative: number;
}

export interface BenefitSpan {
  kind: BenefitKind;
  start: string;
  end: string;
  days: number;
  amount: number;
}

export interface IkukyuSchedule {
  months: ScheduleMonth[];
  spans: Record<BenefitKind, BenefitSpan | null>;
  /** 育児休業給付金の「30日あたり」の目安額 */
  childcarePer30: { first: number; after: number } | null;
}

const DAY_MS = 86_400_000;
const PAYMENT_PERIOD_DAYS = 30;

function parse(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const timestamp = parse(date);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date;
}

function addDays(date: string, days: number): string {
  return new Date(parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

function daysBetweenInclusive(start: string, end: string): number {
  const s = parse(start);
  const e = parse(end);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return 0;
  return Math.floor((e - s) / DAY_MS) + 1;
}

const laterOf = (a: string, b: string) => (a > b ? a : b);
const earlierOf = (a: string, b: string) => (a < b ? a : b);

interface Part {
  kind: BenefitKind;
  startDate: string;
  days: number;
  amount: number;
  /** その給付金の中で、この区間が何日目から始まるか (0始まり) */
  offset: number;
  rate?: number;
}

interface Bucket {
  kind: BenefitKind;
  monthKey: string;
  start: string;
  end: string;
  days: number;
  amount: number;
  minIndex: number;
  maxIndex: number;
  rates: number[];
}

/** 1つの区間を月ごとに日数比例で按分する。累積四捨五入なので合計は必ず元の金額と一致する。 */
function addPart(part: Part, buckets: Map<string, Bucket>): void {
  if (part.days <= 0) return;
  const groups: { key: string; first: string; last: string; days: number; firstIndex: number; lastIndex: number }[] = [];
  for (let i = 0; i < part.days; i += 1) {
    const date = addDays(part.startDate, i);
    const key = date.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.last = date;
      last.days += 1;
      last.lastIndex = part.offset + i;
    } else {
      groups.push({ key, first: date, last: date, days: 1, firstIndex: part.offset + i, lastIndex: part.offset + i });
    }
  }
  let allocated = 0;
  let cumulativeDays = 0;
  for (const group of groups) {
    cumulativeDays += group.days;
    const cumulativeAmount = Math.round((part.amount * cumulativeDays) / part.days);
    const amount = cumulativeAmount - allocated;
    allocated = cumulativeAmount;
    const bucketKey = `${group.key}|${part.kind}`;
    const existing = buckets.get(bucketKey);
    if (existing) {
      existing.start = earlierOf(existing.start, group.first);
      existing.end = laterOf(existing.end, group.last);
      existing.days += group.days;
      existing.amount += amount;
      existing.minIndex = Math.min(existing.minIndex, group.firstIndex);
      existing.maxIndex = Math.max(existing.maxIndex, group.lastIndex);
      if (part.rate !== undefined && !existing.rates.includes(part.rate)) existing.rates.push(part.rate);
    } else {
      buckets.set(bucketKey, {
        kind: part.kind,
        monthKey: group.key,
        start: group.first,
        end: group.last,
        days: group.days,
        amount,
        minIndex: group.firstIndex,
        maxIndex: group.lastIndex,
        rates: part.rate !== undefined ? [part.rate] : [],
      });
    }
  }
}


function nextMonthKey(key: string): string {
  const [y, m] = key.split("-").map(Number);
  const year = m === 12 ? (y ?? 0) + 1 : (y ?? 0);
  const month = m === 12 ? 1 : (m ?? 0) + 1;
  return `${year}-${String(month).padStart(2, "0")}`;
}

function describeRow(bucket: Bucket, inp: IkukyuInputs): string {
  if (bucket.kind === "maternity") {
    return inp.salaryPaidDays > 0 ? "産前産後休業（給与調整を含む概算の按分）" : "産前産後休業";
  }
  if (bucket.kind === "childcare") {
    const rates = [...bucket.rates].sort((a, b) => b - a).map(rate => `${Math.round(rate * 100)}%`);
    return `育休${bucket.minIndex + 1}〜${bucket.maxIndex + 1}日目・給付率${rates.join("→")}`;
  }
  return "賃金日額×13%（最大28日分）";
}

export function buildIkukyuSchedule(inp: IkukyuInputs, result: IkukyuResult): IkukyuSchedule | null {
  if (!isValidDate(result.maternityPeriodStart) || !isValidDate(result.maternityPeriodEnd)) return null;

  const buckets = new Map<string, Bucket>();
  const spans: IkukyuSchedule["spans"] = { maternity: null, childcare: null, support: null };

  // --- 出産手当金 ---
  const leaveStart = inp.maternityLeaveStartDate && isValidDate(inp.maternityLeaveStartDate)
    ? inp.maternityLeaveStartDate
    : result.maternityPeriodStart;
  const leaveEnd = inp.maternityLeaveEndDate && isValidDate(inp.maternityLeaveEndDate)
    ? inp.maternityLeaveEndDate
    : result.maternityPeriodEnd;
  const maternityStart = laterOf(leaveStart, result.maternityPeriodStart);
  const maternityEnd = earlierOf(leaveEnd, result.maternityPeriodEnd);
  const maternityDays = daysBetweenInclusive(maternityStart, maternityEnd);
  if (maternityDays !== result.maternityLeaveDays) return null;
  if (maternityDays > 0 && result.maternityBenefit > 0) {
    addPart({ kind: "maternity", startDate: maternityStart, days: maternityDays, amount: result.maternityBenefit, offset: 0 }, buckets);
    spans.maternity = { kind: "maternity", start: maternityStart, end: maternityEnd, days: maternityDays, amount: result.maternityBenefit };
  }

  // --- 育児休業給付金 ---
  let childcarePer30: IkukyuSchedule["childcarePer30"] = null;
  if (!result.periodIssue && result.childcareLeaveDays > 0 && isValidDate(result.childcareLeaveStart)) {
    const wage = result.childcareDailyWage;
    childcarePer30 = {
      first: Math.floor(wage * 0.67 * PAYMENT_PERIOD_DAYS),
      after: Math.floor(wage * 0.5 * PAYMENT_PERIOD_DAYS),
    };
    const segments: { rate: number; offset: number; days: number }[] = [
      { rate: 0.67, offset: 0, days: result.childcareFirstPeriodDays },
      { rate: 0.5, offset: result.childcareFirstPeriodDays, days: result.childcareAfterPeriodDays },
    ];
    for (const segment of segments) {
      let remaining = segment.days;
      let offset = segment.offset;
      while (remaining > 0) {
        const periodDays = Math.min(PAYMENT_PERIOD_DAYS, remaining);
        addPart({
          kind: "childcare",
          startDate: addDays(result.childcareLeaveStart, offset),
          days: periodDays,
          amount: Math.floor(wage * segment.rate * periodDays),
          offset,
          rate: segment.rate,
        }, buckets);
        remaining -= periodDays;
        offset += periodDays;
      }
    }
    spans.childcare = {
      kind: "childcare",
      start: result.childcareLeaveStart,
      end: result.childcareLeaveEnd,
      days: result.childcareLeaveDays,
      amount: result.childcareBenefit,
    };
  }

  // --- 出生後休業支援給付金（要件を満たす場合のみ） ---
  if (!result.periodIssue
    && result.supportEligibility === "eligible"
    && result.supportBenefit !== null
    && result.supportBenefit > 0
    && result.supportDays > 0) {
    const supportStart = laterOf(result.childcareLeaveStart, result.supportPeriodStart);
    if (isValidDate(supportStart)) {
      addPart({ kind: "support", startDate: supportStart, days: result.supportDays, amount: result.supportBenefit, offset: 0 }, buckets);
      spans.support = {
        kind: "support",
        start: supportStart,
        end: addDays(supportStart, result.supportDays - 1),
        days: result.supportDays,
        amount: result.supportBenefit,
      };
    }
  }

  // --- 検算：月別の合計が calcIkukyu の結果と一致しなければ月別表示は出さない ---
  const sums: Record<BenefitKind, number> = { maternity: 0, childcare: 0, support: 0 };
  const dayCounts: Record<BenefitKind, number> = { maternity: 0, childcare: 0, support: 0 };
  for (const bucket of buckets.values()) {
    sums[bucket.kind] += bucket.amount;
    dayCounts[bucket.kind] += bucket.days;
  }
  if (sums.maternity !== (spans.maternity?.amount ?? 0)) return null;
  if (sums.childcare !== (result.periodIssue ? 0 : result.childcareBenefit)) return null;
  if (sums.support !== (spans.support?.amount ?? 0)) return null;
  if (dayCounts.childcare !== (spans.childcare?.days ?? 0)) return null;

  const keys = [...buckets.values()].map(bucket => bucket.monthKey).sort();
  const firstKey = keys[0];
  const lastKey = keys[keys.length - 1];
  const months: ScheduleMonth[] = [];
  if (firstKey && lastKey) {
    let cumulative = 0;
    let guard = 0;
    for (let key = firstKey; key <= lastKey && guard < 120; key = nextMonthKey(key), guard += 1) {
      const order: BenefitKind[] = ["maternity", "childcare", "support"];
      const rows: ScheduleRow[] = [];
      for (const kind of order) {
        const bucket = buckets.get(`${key}|${kind}`);
        if (bucket) {
          rows.push({
            kind,
            start: bucket.start,
            end: bucket.end,
            days: bucket.days,
            amount: bucket.amount,
            detail: describeRow(bucket, inp),
          });
        }
      }
      const total = rows.reduce((sum, row) => sum + row.amount, 0);
      cumulative += total;
      const [year, month] = key.split("-").map(Number);
      months.push({ key, year: year ?? 0, month: month ?? 0, rows, total, cumulative });
    }
  }

  return { months, spans, childcarePer30 };
}

