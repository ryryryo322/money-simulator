import { useMemo, useRef, useState } from "react";
import Layout from "@/components/Layout";
import { Card, SectionTitle } from "@/components/ui";
import AdSlot from "@/components/AdSlot";
import SimulatorGrid from "@/components/SimulatorGrid";
import { calcIkukyu, type EligibilityAnswer, type IkukyuInputs } from "@/lib/ikukyu";
import {
  buildIkukyuSchedule,
  type BenefitKind,
  type BenefitSpan,
  type ApplicationBatch,
  type IkukyuSchedule,
} from "@/lib/ikukyuSchedule";

/* ------------------------------------------------------------------ */
/* 初期値（計算ロジック側の入力値は従来のまま）                          */
/* ------------------------------------------------------------------ */
const initialInputs: IkukyuInputs = {
  healthInsured: true,
  standardRemunerationAverage: 300_000,
  standardRemunerationMonths: 12,
  expectedBirthDate: "2027-01-15",
  actualBirthDate: "",
  multiplePregnancy: false,
  maternityLeaveStartDate: "",
  maternityLeaveEndDate: "",
  salaryPaidDays: 0,
  salaryPerPaidDay: 0,
  childcareAverageMonthlyWage: 300_000,
  childcareLeaveDays: 365,
  childcareLeaveStartDate: "",
  spouseLeaveEligible: "unknown",
  spouseRequirementException: "unknown",
};

const STANDARD_REMUNERATION_MAX = 1_390_000;
const LEAVE_DAY_PRESETS = [
  { days: 180, label: "180日" },
  { days: 365, label: "1年（365日）" },
  { days: 548, label: "約1年半（548日）" },
  { days: 730, label: "2年（730日）" },
] as const;

const answerLabels: Record<EligibilityAnswer, string> = {
  yes: "はい",
  no: "いいえ",
  unknown: "わからない",
};

/* ------------------------------------------------------------------ */
/* 給付金ごとの色・アイコン（既存セクションの色: 紫/青/オレンジに合わせる） */
/* ------------------------------------------------------------------ */
const KINDS: BenefitKind[] = ["maternity", "childcare", "support"];

const kindStyle: Record<BenefitKind, {
  name: string;
  icon: string;
  title: string;
  tile: string;
  stripe: string;
  bar: string;
  chip: string;
}> = {
  maternity: {
    name: "出産手当金",
    icon: "🤰",
    title: "text-purple-700 dark:text-purple-300",
    tile: "border-purple-200 bg-purple-50 dark:border-purple-800 dark:bg-purple-900/20",
    stripe: "border-l-purple-500",
    bar: "bg-purple-500",
    chip: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
  },
  childcare: {
    name: "育児休業給付金",
    icon: "🍼",
    title: "text-blue-700 dark:text-blue-300",
    tile: "border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-900/20",
    stripe: "border-l-blue-500",
    bar: "bg-blue-500",
    chip: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  },
  support: {
    name: "出生後休業支援給付金",
    icon: "👶",
    title: "text-orange-700 dark:text-orange-300",
    tile: "border-orange-200 bg-orange-50 dark:border-orange-800 dark:bg-orange-900/20",
    stripe: "border-l-orange-500",
    bar: "bg-orange-500",
    chip: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300",
  },
};

/* ------------------------------------------------------------------ */
/* 表示用の小さな関数                                                   */
/* ------------------------------------------------------------------ */
const fmtYen = (amount: number) => `${Math.round(amount).toLocaleString()}円`;
const fmtDate = (date: string) => date ? new Date(`${date}T00:00:00`).toLocaleDateString("ja-JP") : "未入力";

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split("-").map(Number);
  return [y ?? 0, m ?? 0, d ?? 0];
}
const fmtJaDate = (date: string) => {
  const [y, m, d] = parts(date);
  return `${y}年${m}月${d}日`;
};
const fmtMD = (date: string) => {
  const [, m, d] = parts(date);
  return `${m}/${d}`;
};
const fmtMonthRange = (start: string, end: string) => {
  const [y1, m1] = parts(start);
  const [y2, m2] = parts(end);
  if (y1 === y2 && m1 === m2) return `${y1}年${m1}月`;
  return `${y1}年${m1}月〜${y1 === y2 ? "" : `${y2}年`}${m2}月`;
};

const fmtJaRange = (start: string, end: string) => {
  const [y1] = parts(start);
  const [y2, m2, d2] = parts(end);
  return y1 === y2 ? `${fmtJaDate(start)}〜${m2}月${d2}日` : `${fmtJaDate(start)}〜${fmtJaDate(end)}`;
};
const isIsoDate = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(`${date}T00:00:00Z`));
/** 開始日・終了日を両方含む日数。終了日が開始日より前なら0 */
const daysInclusive = (start: string, end: string) => {
  const diff = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`);
  return Number.isFinite(diff) && diff >= 0 ? Math.floor(diff / 86_400_000) + 1 : 0;
};

/* ------------------------------------------------------------------ */
/* 入力部品                                                             */
/* ------------------------------------------------------------------ */
function ChoiceButton<T extends string>({
  value,
  selected,
  label,
  onChange,
}: {
  value: T;
  selected: T;
  label: string;
  onChange: (value: T) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected === value}
      onClick={() => onChange(value)}
      className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
        selected === value
          ? "border-brand-500 bg-brand-500 text-white"
          : "border-gray-200 bg-white text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
      }`}
    >
      {label}
    </button>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  help,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  help?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="mb-4 block">
      <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
      <span className="flex items-center gap-2">
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={event => onChange(Math.min(max, Math.max(min, Number(event.target.value) || 0)))}
          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-base text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
        />
        <span className="shrink-0 text-sm text-gray-500">{unit}</span>
      </span>
      {help && <span className="mt-1 block text-xs leading-relaxed text-gray-500 dark:text-gray-400">{help}</span>}
    </label>
  );
}

function DateField({
  label,
  value,
  help,
  onChange,
}: {
  label: string;
  value: string;
  help?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="mb-4 block">
      <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
      <input
        type="date"
        value={value}
        onChange={event => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-base text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
      />
      {help && <span className="mt-1 block text-xs leading-relaxed text-gray-500 dark:text-gray-400">{help}</span>}
    </label>
  );
}

function AnswerField({
  label,
  value,
  help,
  onChange,
}: {
  label: string;
  value: EligibilityAnswer;
  help: string;
  onChange: (value: EligibilityAnswer) => void;
}) {
  return (
    <fieldset className="mb-5">
      <legend className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{label}</legend>
      <div className="flex gap-2">
        {(["yes", "no", "unknown"] as const).map(answer => (
          <ChoiceButton
            key={answer}
            value={answer}
            selected={value}
            label={answerLabels[answer]}
            onChange={onChange}
          />
        ))}
      </div>
      <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{help}</p>
    </fieldset>
  );
}

/* ------------------------------------------------------------------ */
/* 結果表示の部品                                                       */
/* ------------------------------------------------------------------ */
function Timeline({ spans }: { spans: IkukyuSchedule["spans"] }) {
  const active = KINDS.map(kind => spans[kind]).filter((span): span is BenefitSpan => span !== null);
  if (active.length === 0) return null;
  const startMs = Math.min(...active.map(span => Date.parse(`${span.start}T00:00:00Z`)));
  const endMs = Math.max(...active.map(span => Date.parse(`${span.end}T00:00:00Z`))) + 86_400_000;
  const total = Math.max(endMs - startMs, 86_400_000);
  const pct = (ms: number) => ((ms - startMs) / total) * 100;

  // 月初の目盛り（最大6個程度）
  const ticks: { label: string; left: number }[] = [];
  const first = new Date(startMs);
  let year = first.getUTCFullYear();
  let month = first.getUTCMonth();
  const all: { label: string; ms: number }[] = [{ label: `${year}/${month + 1}`, ms: startMs }];
  for (let guard = 0; guard < 120; guard += 1) {
    month += 1;
    if (month > 11) { month = 0; year += 1; }
    const ms = Date.UTC(year, month, 1);
    if (ms >= endMs) break;
    all.push({ label: `${year}/${month + 1}`, ms });
  }
  const step = Math.max(1, Math.ceil(all.length / 6));
  all.forEach((tick, index) => {
    if (index % step === 0) ticks.push({ label: tick.label, left: pct(tick.ms) });
  });

  return (
    <div className="mt-5">
      <h3 className="mb-2 text-sm font-bold text-gray-900 dark:text-white">給付金ごとの対象期間</h3>
      <div className="relative mb-1 h-4 text-[10px] text-gray-400">
        {ticks.map(tick => (
          <span
            key={tick.label}
            className="absolute whitespace-nowrap"
            style={{
              left: `${tick.left}%`,
              transform: `translateX(${tick.left < 8 ? "0" : tick.left > 92 ? "-100%" : "-50%"})`,
            }}
          >
            {tick.label}
          </span>
        ))}
      </div>
      <div className="space-y-3">
        {KINDS.map(kind => {
          const span = spans[kind];
          if (!span) return null;
          const left = pct(Date.parse(`${span.start}T00:00:00Z`));
          const width = pct(Date.parse(`${span.end}T00:00:00Z`) + 86_400_000) - left;
          return (
            <div key={kind}>
              <p className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 text-xs">
                <span className={`font-bold ${kindStyle[kind].title}`}>
                  <span aria-hidden="true">{kindStyle[kind].icon} </span>{kindStyle[kind].name}
                </span>
                <span className="text-gray-500 dark:text-gray-400">{fmtJaRange(span.start, span.end)}</span>
              </p>
              <div className="relative h-3 rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  className={`absolute top-0 h-3 rounded-full ${kindStyle[kind].bar}`}
                  style={{ left: `${left}%`, width: `${Math.max(width, 1.5)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function periodRateText(days67: number, days50: number) {
  if (days50 === 0) return "給付率67%";
  if (days67 === 0) return "給付率50%";
  return `67%${days67}日＋50%${days50}日`;
}

function BatchCard({ batch }: { batch: ApplicationBatch }) {
  const isFirst = batch.number === 1;
  return (
    <li className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900">
      <div className="px-4 pb-3 pt-4">
        <p className="text-sm font-black text-blue-700 dark:text-blue-300">【第{batch.number}回】</p>
        <h4 className="mt-0.5 text-lg font-black text-gray-900 dark:text-white">{fmtJaRange(batch.start, batch.end)}</h4>
        <p className="text-xs text-gray-500 dark:text-gray-400">対象期間（支給単位期間 {batch.periods.length}つ分）</p>
      </div>
      <ul className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-gray-800 dark:border-gray-800">
        <li className={`flex items-start justify-between gap-3 border-l-4 px-4 py-3 ${kindStyle.childcare.stripe}`}>
          <p className={`min-w-0 flex-1 text-sm font-bold ${kindStyle.childcare.title}`}>
            <span aria-hidden="true">{kindStyle.childcare.icon} </span>{kindStyle.childcare.name}
          </p>
          <p className="shrink-0 text-xl font-black tabular-nums text-gray-900 dark:text-white">{fmtYen(batch.childcareAmount)}</p>
        </li>
        {batch.supportAmount > 0 && (
          <li className={`flex items-start justify-between gap-3 border-l-4 px-4 py-3 ${kindStyle.support.stripe}`}>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-bold ${kindStyle.support.title}`}>
                <span aria-hidden="true">{kindStyle.support.icon} </span>{kindStyle.support.name}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">対象 {batch.supportDays}日分</p>
            </div>
            <p className="shrink-0 text-xl font-black tabular-nums text-gray-900 dark:text-white">{fmtYen(batch.supportAmount)}</p>
          </li>
        )}
      </ul>
      <div className="flex items-baseline justify-between gap-3 bg-gray-50 px-4 py-3 dark:bg-gray-800">
        <p className="text-sm font-bold text-gray-700 dark:text-gray-300">第{batch.number}回の合計</p>
        <p className="break-words text-2xl font-black tabular-nums text-gray-900 dark:text-white">{fmtYen(batch.total)}</p>
      </div>
      <p className="px-4 pt-3 text-xs leading-relaxed text-gray-600 dark:text-gray-400">
        申請時期の目安：{fmtJaDate(batch.earliestApply)}以降
        {isFirst && batch.firstApplicationDeadline
          ? `（初回の申請期限は原則${fmtJaDate(batch.firstApplicationDeadline)}）`
          : "（ハローワークが指定する申請期間に従います）"}
      </p>
      <details className="px-4 pb-3 pt-2">
        <summary className="cursor-pointer select-none text-xs font-medium text-gray-500 dark:text-gray-400">支給単位期間の内訳</summary>
        <ul className="mt-2 space-y-2">
          {batch.periods.map(period => (
            <li key={period.index} className="flex items-start justify-between gap-3 text-xs">
              <div className="min-w-0 flex-1">
                <p className="text-gray-800 dark:text-gray-200">
                  期間{period.index}：{fmtMD(period.start)}〜{fmtMD(period.end)}
                </p>
                <p className="text-gray-500 dark:text-gray-400">
                  {period.payDays}日分{period.payDays !== period.calendarDays ? `（暦${period.calendarDays}日）` : ""}・{periodRateText(period.days67, period.days50)}
                </p>
              </div>
              <p className="shrink-0 font-bold tabular-nums text-gray-900 dark:text-white">{fmtYen(period.benefit)}</p>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* ページ本体                                                           */
/* ------------------------------------------------------------------ */
export default function Ikukyu() {
  const [inputs, setInputs] = useState(initialInputs);
  const [separateRemuneration, setSeparateRemuneration] = useState(false);
  const [childcareEndDate, setChildcareEndDate] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const set = <K extends keyof IkukyuInputs>(key: K, value: IkukyuInputs[K]) =>
    setInputs(previous => ({ ...previous, [key]: value }));

  // 「標準報酬月額を別に入力」しない場合は、休業前の月給と同額で計算する（画面にも明記）
  const baseInputs = useMemo<IkukyuInputs>(
    () => separateRemuneration
      ? inputs
      : {
        ...inputs,
        standardRemunerationAverage: Math.min(inputs.childcareAverageMonthlyWage, STANDARD_REMUNERATION_MAX),
      },
    [inputs, separateRemuneration],
  );

  // 育休の終了日が入力されたら、開始日からの日数に換算して計算に渡す（計算ロジックは日数を受け取る）
  const defaultChildcareStart = useMemo(() => calcIkukyu(baseInputs).childcareLeaveStart, [baseInputs]);
  const effectiveChildcareStart = inputs.childcareLeaveStartDate || defaultChildcareStart;
  let leaveDays = inputs.childcareLeaveDays;
  let endNotice: string | null = null;
  if (childcareEndDate && isIsoDate(effectiveChildcareStart) && isIsoDate(childcareEndDate)) {
    const daysFromEnd = daysInclusive(effectiveChildcareStart, childcareEndDate);
    if (daysFromEnd === 0) {
      endNotice = `終了日が開始日より前のため、日数の指定（${inputs.childcareLeaveDays}日）で計算しています。`;
    } else if (daysFromEnd > 730) {
      leaveDays = 730;
      endNotice = "育休は最大730日（2年）まで試算できるため、730日で計算しています。";
    } else {
      leaveDays = daysFromEnd;
    }
  }
  const calcInputs = useMemo<IkukyuInputs>(
    () => ({ ...baseInputs, childcareLeaveDays: leaveDays }),
    [baseInputs, leaveDays],
  );
  const result = useMemo(() => calcIkukyu(calcInputs), [calcInputs]);
  const schedule = useMemo(() => buildIkukyuSchedule(result), [result]);
  const endDateValue = childcareEndDate
    || (leaveDays > 0 && isIsoDate(result.childcareLeaveEnd) ? result.childcareLeaveEnd : "");

  const actualProvided = Boolean(inputs.actualBirthDate);
  const supportStatus = result.supportEligibility === "eligible"
    ? "対象要件を満たす入力です"
    : result.supportEligibility === "ineligible"
      ? "入力条件では対象外です"
      : "要件を確認できないため金額は未確定です";
  const totalPendingMessage = result.periodIssue
    ?? (!inputs.actualBirthDate
      ? "実際の出生日が未入力のため、予定日を仮定した参考計算です。合計額は確定していません。"
      : result.maternityLeaveStartAssumed
        ? "出産日が予定日より早く、産休の開始日が未入力のため、出産手当金は概算です。合計額は確定していません。"
        : "出生後休業支援給付金の要件が未確認のため、合計額は確定していません。");

  const spans = schedule?.spans;
  const allSpans = spans ? KINDS.map(kind => spans[kind]).filter((span): span is BenefitSpan => span !== null) : [];
  const overallStart = allSpans.length ? allSpans.reduce((min, span) => (span.start < min ? span.start : min), allSpans[0]?.start ?? "") : "";
  const overallEnd = allSpans.length ? allSpans.reduce((max, span) => (span.end > max ? span.end : max), allSpans[0]?.end ?? "") : "";
  const firstBatch = schedule?.batches[0];

  const showSpouseException = inputs.spouseLeaveEligible !== "yes";

  // 出生後休業支援給付金の「対象外」理由（getSupportEligibility の判定順に合わせた表示用）
  const supportIneligibleReason = result.childcareLeaveDays <= 0
    ? "育休を取得しない入力のため対象外です。"
    : result.supportDays < 14
      ? "対象期間内の育休が14日未満のため対象外です。"
      : "配偶者の要件を満たさない入力のため対象外です。";

  const scrollToResult = () => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const openDetails = () => {
    setDetailsOpen(true);
    window.setTimeout(() => detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  const setLeaveDays = (days: number) => {
    set("childcareLeaveDays", days);
    setChildcareEndDate("");
  };

  return (
    <Layout title="育児休業給付金シミュレーター" hasPageHeading>
      <div className="space-y-8">
        <header className="space-y-2">
          <h1 className="text-xl font-black leading-snug text-gray-900 dark:text-white">
            育児休業給付金シミュレーター
            <span className="block text-brand-500">出産手当金・育休手当を計算</span>
          </h1>
          <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
            標準報酬月額と休業前の賃金、出産予定日・育休期間から、出産手当金、育児休業給付金、出生後休業支援給付金を概算します。
          </p>
        </header>

        {/* ---------------- 基本入力 ---------------- */}
        <section>
          <SectionTitle color="blue">まず入力する項目</SectionTitle>
          <Card>
            <DateField
              label="出産予定日"
              value={inputs.expectedBirthDate}
              help="産休の期間（出産手当金）と、出生後休業支援給付金の対象期間を決めるために使います。"
              onChange={value => set("expectedBirthDate", value)}
            />
            <DateField
              label="実際の出産日（まだなら空欄）"
              value={inputs.actualBirthDate}
              help="入力すると期間が確定し、合計額を表示できます。空欄の間は予定日での参考値です。"
              onChange={value => set("actualBirthDate", value)}
            />
            <DateField
              label="育休の開始日（わからなければ空欄）"
              value={inputs.childcareLeaveStartDate}
              help={inputs.childcareLeaveStartDate
                ? "育児休業給付金の対象期間の始まりです。産後休業と重なる日付は未確定になります。"
                : `育児休業給付金の対象期間の始まりです。空欄は産後休業の翌日（${isIsoDate(defaultChildcareStart) ? fmtJaDate(defaultChildcareStart) : "出産予定日を入力してください"}）として計算します。`}
              onChange={value => set("childcareLeaveStartDate", value)}
            />
            <DateField
              label="育休の終了日"
              value={endDateValue}
              help="育児休業給付金の期間と金額を決めるために使います。日数で指定したい場合は、下の詳細設定で入力できます。"
              onChange={setChildcareEndDate}
            />
            {endNotice && (
              <p role="status" className="-mt-2 mb-4 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs leading-relaxed text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
                {endNotice}
              </p>
            )}
            <NumberField
              label="休業前の月給（税・社会保険料を引く前）"
              value={inputs.childcareAverageMonthlyWage}
              min={0}
              max={1_500_000}
              step={1_000}
              unit="円／月"
              help={separateRemuneration
                ? "各給付金の日額を計算するために使います。休業開始前6か月の平均（賞与を除く）です。"
                : "各給付金の日額を計算するために使います。休業開始前6か月の平均（賞与を除く）で、標準報酬月額も同額として計算します。"}
              onChange={value => set("childcareAverageMonthlyWage", value)}
            />

            <button
              type="button"
              onClick={scrollToResult}
              className="w-full rounded-xl bg-brand-500 px-4 py-3 text-sm font-bold text-white"
            >
              結果を見る ↓
            </button>
          </Card>

          {/* ---------------- 詳細設定（折りたたみ） ---------------- */}
          <details
            ref={detailsRef}
            open={detailsOpen}
            onToggle={event => setDetailsOpen(event.currentTarget.open)}
            className="mt-4 rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
          >
            <summary className="cursor-pointer select-none px-4 py-3 text-sm font-bold text-gray-800 dark:text-gray-200">
              詳細設定（受給要件・個別の条件）
              <span className="mt-0.5 block text-xs font-normal text-gray-500 dark:text-gray-400">
                配偶者の育休・健康保険・多胎・産休の日付・標準報酬月額・休業中の給与
              </span>
            </summary>
            <div className="border-t border-gray-100 px-4 pb-2 pt-4 dark:border-gray-800">
              <h3 className="mb-3 text-sm font-black text-gray-900 dark:text-white">受給要件の確認</h3>
              <fieldset className="mb-5">
                <legend className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">健康保険の被保険者本人ですか？</legend>
                <div className="flex gap-2">
                  <ChoiceButton value="yes" selected={inputs.healthInsured ? "yes" : "no"} label="はい（会社員など）" onChange={() => set("healthInsured", true)} />
                  <ChoiceButton value="no" selected={inputs.healthInsured ? "yes" : "no"} label="いいえ" onChange={() => set("healthInsured", false)} />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                  出産手当金の対象かどうかの確認です。被扶養者・国民健康保険の加入者は対象外です。
                </p>
              </fieldset>
              <AnswerField
                label="配偶者も、対象期間に14日以上の育休を取りますか？"
                value={inputs.spouseLeaveEligible}
                help="出生後休業支援給付金（最大28日分を13%上乗せ）の要件の確認です。「わからない」のままだと、この給付金は合計に含まれません。"
                onChange={value => set("spouseLeaveEligible", value)}
              />
              {showSpouseException && (
                <AnswerField
                  label="配偶者の育休が不要になる例外に当てはまりますか？"
                  value={inputs.spouseRequirementException}
                  help="配偶者がいない、DVによる別居、配偶者が無業・自営業・フリーランス、産後休業中など、法定の例外の確認です。職場の都合は含みません。"
                  onChange={value => set("spouseRequirementException", value)}
                />
              )}

              <h3 className="mb-3 mt-6 border-t border-gray-100 pt-5 text-sm font-black text-gray-900 dark:border-gray-800 dark:text-white">個別の条件</h3>
              <fieldset className="mb-5">
                <legend className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">妊娠の種類</legend>
                <div className="flex gap-2">
                  <ChoiceButton value="no" selected={inputs.multiplePregnancy ? "yes" : "no"} label="単胎" onChange={() => set("multiplePregnancy", false)} />
                  <ChoiceButton value="yes" selected={inputs.multiplePregnancy ? "yes" : "no"} label="多胎" onChange={() => set("multiplePregnancy", true)} />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                  産前の対象期間（単胎42日・多胎98日）を決めるために使います。
                </p>
              </fieldset>

              <DateField
                label="産休の開始日（空欄は産前期間の開始日）"
                value={inputs.maternityLeaveStartDate}
                help="法定の産前期間と違う日から休む場合だけ入力します。"
                onChange={value => set("maternityLeaveStartDate", value)}
              />
              <DateField
                label="産休の終了日（空欄は産後期間の終了日）"
                value={inputs.maternityLeaveEndDate}
                help="法定の産後期間と違う場合だけ入力します。異なる日付を入れると、育休給付は未確定になります。"
                onChange={value => set("maternityLeaveEndDate", value)}
              />

              <fieldset className="mb-5">
                <legend className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">標準報酬月額（出産手当金の計算に使用）</legend>
                <div className="flex gap-2">
                  <ChoiceButton
                    value="same"
                    selected={separateRemuneration ? "separate" : "same"}
                    label="月給と同額で計算"
                    onChange={() => setSeparateRemuneration(false)}
                  />
                  <ChoiceButton
                    value="separate"
                    selected={separateRemuneration ? "separate" : "same"}
                    label="別に入力する"
                    onChange={() => {
                      setSeparateRemuneration(true);
                      set("standardRemunerationAverage", Math.min(inputs.childcareAverageMonthlyWage, STANDARD_REMUNERATION_MAX));
                    }}
                  />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                  出産手当金の日額の基準になる、健康保険上の月額です。月給と大きく違う場合は別に入力してください。
                </p>
              </fieldset>
              {separateRemuneration && (
                <NumberField
                  label="標準報酬月額の平均"
                  value={inputs.standardRemunerationAverage}
                  min={0}
                  max={STANDARD_REMUNERATION_MAX}
                  step={1_000}
                  unit="円／月"
                  help="直近12か月の平均額。12か月未満の場合は、継続した加入月数の平均額です。"
                  onChange={value => set("standardRemunerationAverage", value)}
                />
              )}
              <NumberField
                label="支給開始日前に継続して加入していた月数"
                value={inputs.standardRemunerationMonths}
                min={1}
                max={12}
                unit="か月"
                help="12か月未満の場合に、計算基準を平均額と32万円の低い方にするために使います（2025年4月以降の支給開始）。"
                onChange={value => set("standardRemunerationMonths", value)}
              />
              <NumberField
                label="産休中に給与が支払われた日数"
                value={inputs.salaryPaidDays}
                min={0}
                max={180}
                unit="日"
                help="給与が出た日は、手当との差額で概算するために使います。"
                onChange={value => set("salaryPaidDays", value)}
              />
              <NumberField
                label="給与が支払われた日の給与日額"
                value={inputs.salaryPerPaidDay}
                min={0}
                max={100_000}
                step={100}
                unit="円／日"
                help="上の日数に対応する給与の日額です。"
                onChange={value => set("salaryPerPaidDay", value)}
              />

              <div className="mb-4">
                <p className="mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">育休の期間を日数で指定する</p>
                <div className="mb-2 grid grid-cols-2 gap-2">
                  {LEAVE_DAY_PRESETS.map(preset => (
                    <button
                      key={preset.days}
                      type="button"
                      aria-pressed={leaveDays === preset.days}
                      onClick={() => setLeaveDays(preset.days)}
                      className={`rounded-xl border px-2 py-2 text-xs font-medium transition-colors ${
                        leaveDays === preset.days
                          ? "border-brand-500 bg-brand-500 text-white"
                          : "border-gray-200 bg-white text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <NumberField
                  label="育休の日数（0〜730日）"
                  value={leaveDays}
                  min={0}
                  max={730}
                  unit="日"
                  help="終了日の代わりに日数で指定する場合に使います。入力すると終了日は開始日からの日数で決まります。"
                  onChange={setLeaveDays}
                />
              </div>
            </div>
          </details>
        </section>

        {/* ---------------- 結果 ---------------- */}
        <section ref={resultRef} className="scroll-mt-4">
          <SectionTitle color="green">受け取れる給付金の見込み</SectionTitle>
          {result.periodIssue && (
            <p role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
              {result.periodIssue}
            </p>
          )}

          {/* 1. 3種類の合計 */}
          <div className="mb-4 rounded-2xl bg-gradient-to-r from-purple-500 to-pink-400 p-5">
            <p className="mb-1 text-center text-xs font-medium text-white/80">3種類の給付金 合計見込み</p>
            <p className="text-center text-3xl font-black text-white">
              {result.totalBenefit === null ? "要件確認後に算出" : fmtYen(result.totalBenefit)}
            </p>
            {overallStart && overallEnd && (
              <p className="mt-2 text-center text-xs font-medium text-white/90">
                対象期間：{fmtMonthRange(overallStart, overallEnd)}
                {result.totalBenefit === null ? "（確認できた給付金の範囲）" : ""}
              </p>
            )}
            <ul className="mt-3 space-y-1.5 border-t border-white/30 pt-3 text-sm text-white">
              <li className="flex items-baseline justify-between gap-3">
                <span><span aria-hidden="true">{kindStyle.maternity.icon} </span>{kindStyle.maternity.name}</span>
                <span className="font-bold tabular-nums">
                  {!inputs.healthInsured ? "対象外" : result.maternityLeaveStartAssumed ? `約${fmtYen(result.maternityBenefit)}（概算）` : fmtYen(result.maternityBenefit)}
                </span>
              </li>
              <li className="flex items-baseline justify-between gap-3">
                <span><span aria-hidden="true">{kindStyle.childcare.icon} </span>{kindStyle.childcare.name}</span>
                <span className="font-bold tabular-nums">{result.periodIssue ? "未確定" : fmtYen(result.childcareBenefit)}</span>
              </li>
              <li className="flex items-baseline justify-between gap-3">
                <span><span aria-hidden="true">{kindStyle.support.icon} </span>{kindStyle.support.name}</span>
                <span className="font-bold tabular-nums">
                  {result.periodIssue || result.supportEligibility === "unknown"
                    ? "未確定"
                    : result.supportEligibility === "ineligible" ? "対象外" : fmtYen(result.supportBenefit ?? 0)}
                </span>
              </li>
            </ul>
            <p className="mt-3 text-center text-xs leading-relaxed text-white/80">
              {result.totalBenefit === null
                ? totalPendingMessage
                : "支給決定額・実際の振込時期を示すものではありません。"}
            </p>
          </div>

          {schedule && <Timeline spans={schedule.spans} />}

          {/* 2. 出産手当金 */}
          <div className={`mt-6 rounded-2xl border p-4 ${kindStyle.maternity.tile}`}>
            <h3 className={`flex flex-wrap items-center gap-2 text-sm font-black ${kindStyle.maternity.title}`}>
              <span aria-hidden="true" className="text-lg">{kindStyle.maternity.icon}</span>
              出産手当金（健康保険）
              {result.maternityLeaveStartAssumed && inputs.healthInsured && (
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${kindStyle.maternity.chip}`}>概算</span>
              )}
            </h3>
            {!inputs.healthInsured ? (
              <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">健康保険の被保険者本人ではない入力のため、対象外として計算しています。</p>
            ) : spans?.maternity ? (
              <>
                <p className="mt-1 break-words text-3xl font-black tabular-nums text-gray-900 dark:text-white">
                  {result.maternityLeaveStartAssumed ? "約" : ""}{fmtYen(result.maternityBenefit)}
                </p>
                <p className="mt-2 text-sm font-medium text-gray-800 dark:text-gray-200">
                  対象期間：{fmtJaRange(spans.maternity.start, spans.maternity.end)}（{spans.maternity.days}日）
                </p>
                <p className="text-xs text-gray-600 dark:text-gray-400">日額 {fmtYen(result.maternityDailyBenefit)}</p>
                {result.maternityLeaveStartAssumed && (
                  <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
                    <p>出産日が予定日より早く、産休の開始日が未入力です。予定日を基準にした産前休業の開始日（{fmtJaDate(result.maternityEffectiveStart)}）から休んだと仮定した概算で、合計額は確定していません。</p>
                    <button
                      type="button"
                      onClick={openDetails}
                      className="mt-2 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-white"
                    >
                      詳細設定で産休の開始日を入力する
                    </button>
                  </div>
                )}
                <div className="mt-3 border-t border-purple-200 pt-3 text-xs leading-relaxed text-gray-700 dark:border-purple-800 dark:text-gray-300">
                  <p className="font-bold">申請時期の目安</p>
                  <p>
                    産後休業が終わる{fmtJaDate(spans.maternity.end)}の翌日以降にまとめて申請する方法のほか、産前・産後などに分けて申請する方法もあります。
                    どちらになるかは、勤務先と加入先の健康保険の手続きで変わります。
                  </p>
                  <p className="mt-1 text-gray-500 dark:text-gray-400">育児休業給付金とは別の申請で、振込時期も申請・審査によって変わります。</p>
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">対象となる産休の日数がありません。日付を確認してください。</p>
            )}
          </div>

          {/* 3. 育児休業給付金・出生後休業支援給付金の申請スケジュール */}
          <div className="mt-8">
            <h3 className="mb-1 text-base font-black text-gray-900 dark:text-white">育児休業給付金の申請スケジュール（2か月ごと）</h3>
            <p className="mb-3 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              育休開始日から1か月ごとの「支給単位期間」を、原則2か月分（2期間）ずつまとめて申請します。各回の金額は、支給単位期間ごとの計算結果を合計したものです。
              {firstBatch?.firstApplicationDeadline
                ? `初回は育休開始から2か月が過ぎた${fmtJaDate(firstBatch.earliestApply)}以降に申請でき、期限は原則${fmtJaDate(firstBatch.firstApplicationDeadline)}です。2回目以降は、ハローワークが指定する申請期間に従います。`
                : ""}
            </p>

            {result.supportEligibility === "ineligible" && !result.periodIssue && (
              <p className="mb-3 rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs leading-relaxed text-orange-900 dark:border-orange-800 dark:bg-orange-900/20 dark:text-orange-200">
                {kindStyle.support.name}：{supportIneligibleReason}
              </p>
            )}
            {result.supportEligibility === "unknown" && !result.periodIssue && (
              <div className="mb-3 rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs leading-relaxed text-orange-900 dark:border-orange-800 dark:bg-orange-900/20 dark:text-orange-200">
                <p>
                  {kindStyle.support.name}は、{!actualProvided ? "実際の出産日が未入力のため" : "配偶者の育休の要件が未確認のため"}、金額に含めていません。
                  対象になる場合は、第1回の金額に加わります（対象期間の目安：{fmtJaDate(result.supportPeriodStart)}〜{fmtJaDate(result.supportPeriodEnd)}）。
                </p>
                {actualProvided && (
                  <button
                    type="button"
                    onClick={openDetails}
                    className="mt-2 rounded-lg bg-orange-500 px-3 py-2 text-xs font-bold text-white"
                  >
                    詳細設定を開いて回答する
                  </button>
                )}
              </div>
            )}

            {schedule && schedule.batches.length > 0 ? (
              <ol className="space-y-4">
                {schedule.batches.map(batch => <BatchCard key={batch.number} batch={batch} />)}
              </ol>
            ) : (
              <p className="rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400">
                {result.periodIssue
                  ? "期間の確認が必要なため、育児休業給付金の申請スケジュールは作成できません。入力内容を確認してください。"
                  : schedule === null
                    ? "申請スケジュールを作成できませんでした。入力内容を確認してください。"
                    : "育休を取得しない入力のため、育児休業給付金はありません。"}
              </p>
            )}
          </div>

          {/* 4. 申請時期・振込時期に関する注意事項 */}
          <div className="mt-6 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs leading-relaxed text-sky-900 dark:border-sky-800 dark:bg-sky-900/20 dark:text-sky-200">
            <p className="font-bold">「対象期間」「申請時期」「振込時期」は別です。</p>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              <li>この画面の日付は、給付金の対象になる期間と、申請できる時期の目安です。振込日ではありません。</li>
              <li>育児休業給付金は、支給決定後、振込まで概ね1週間程度とされていますが、審査や勤務先の手続きによって変わります。</li>
              <li>出産手当金は、育児休業給付金とは別の申請です。申請時期や振込時期は、勤務先と健康保険の手続きで変わります。</li>
            </ul>
          </div>

          {/* 計算の内訳（従来の詳細表示） */}
          <details className="mt-6 rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
            <summary className="cursor-pointer select-none px-4 py-3 text-sm font-bold text-gray-800 dark:text-gray-200">
              計算の内訳を見る
            </summary>
            <div className="border-t border-gray-100 px-4 pb-4 pt-3 dark:border-gray-800">
              <h3 className="mb-2 text-sm font-bold text-gray-900 dark:text-white">出産手当金</h3>
              <div className="flex justify-between gap-3 border-b border-gray-100 py-2 text-sm dark:border-gray-800">
                <span className="text-gray-500">支給対象期間</span>
                <span className="text-right">{fmtDate(result.maternityPeriodStart)}〜{fmtDate(result.maternityPeriodEnd)}（最大{result.maternityPeriodDays}日）</span>
              </div>
              <div className="flex justify-between gap-3 border-b border-gray-100 py-2 text-sm dark:border-gray-800">
                <span className="text-gray-500">支給対象の休業日数</span>
                <span>{result.maternityLeaveDays}日</span>
              </div>
              <div className="flex justify-between gap-3 border-b border-gray-100 py-2 text-sm dark:border-gray-800">
                <span className="text-gray-500">標準報酬月額の計算基準</span>
                <span>{fmtYen(result.maternityReferenceMonthlyRemuneration)}</span>
              </div>
              <div className="flex justify-between gap-3 border-b border-gray-100 py-2 text-sm dark:border-gray-800">
                <span className="text-gray-500">出産手当金の日額</span>
                <span>{fmtYen(result.maternityDailyBenefit)}</span>
              </div>
              <div className="flex justify-between gap-3 border-b border-gray-100 py-2 text-sm dark:border-gray-800">
                <span className="text-gray-500">見込み額</span>
                <strong>{fmtYen(result.maternityBenefit)}</strong>
              </div>

              <h3 className="mb-2 mt-5 text-sm font-bold text-gray-900 dark:text-white">育児休業給付金</h3>
              <div className="flex justify-between gap-3 border-b border-gray-100 py-2 text-sm dark:border-gray-800">
                <span className="text-gray-500">賃金日額（上限・下限適用後）</span>
                <span>{fmtYen(result.childcareDailyWage)}</span>
              </div>
              <div className="flex justify-between gap-3 border-b border-gray-100 py-2 text-sm dark:border-gray-800">
                <span className="text-gray-500">育休の期間</span>
                <span className="text-right">{result.periodIssue ? "未確定" : `${result.childcareLeaveDays}日（${fmtDate(result.childcareLeaveStart)}〜${fmtDate(result.childcareLeaveEnd)}）`}</span>
              </div>
              <div className="flex justify-between gap-3 border-b border-gray-100 py-2 text-sm dark:border-gray-800">
                <span className="text-gray-500">支給単位期間の数</span>
                <span>{result.periodIssue ? "未確定" : `${result.childcarePeriods.length}期間`}</span>
              </div>
              <div className="flex justify-between gap-3 border-b border-gray-100 py-2 text-sm dark:border-gray-800">
                <span className="text-gray-500">支給日数の通算180日まで（67%）</span>
                <span>{result.periodIssue ? "未確定" : `${result.childcareFirstPeriodDays}日・${fmtYen(result.childcareFirstBenefit)}`}</span>
              </div>
              <div className="flex justify-between gap-3 border-b border-gray-100 py-2 text-sm dark:border-gray-800">
                <span className="text-gray-500">181日目以降（50%）</span>
                <span>{result.periodIssue ? "未確定" : `${result.childcareAfterPeriodDays}日・${fmtYen(result.childcareAfterBenefit)}`}</span>
              </div>
              <div className="flex justify-between gap-3 border-b border-gray-100 py-2 text-sm dark:border-gray-800">
                <span className="text-gray-500">見込み額</span>
                <strong>{result.periodIssue ? "未確定" : fmtYen(result.childcareBenefit)}</strong>
              </div>

              <h3 className="mb-2 mt-5 text-sm font-bold text-gray-900 dark:text-white">出生後休業支援給付金</h3>
              <div className="flex justify-between gap-3 py-2 text-sm">
                <span className="text-gray-500">{result.periodIssue ? "期間確認のため未確定" : `${supportStatus}（対象期間内 ${result.supportDays}日）`}</span>
                <strong>{result.periodIssue || result.supportBenefit === null ? "未確定" : fmtYen(result.supportBenefit)}</strong>
              </div>
              <p className="text-xs text-gray-400">
                対象期間の目安：{fmtDate(result.supportPeriodStart)}〜{fmtDate(result.supportPeriodEnd)}
              </p>
              {result.supportEligibility === "eligible" && (
                <p className="text-xs text-gray-400">休業開始時賃金日額×{result.supportDays}日（最大28日）×13%（支給単位期間ごとに計算して合算）</p>
              )}

              <p className="mt-5 text-xs leading-relaxed text-gray-400">
                休業開始時賃金日額は、原則として休業開始前6か月の総支給額（賞与を除く）÷180です。2026年8月1日から2027年7月31日までの賃金日額上限は16,540円、下限は3,203円として計算します。育児休業給付金は、育休開始日から暦の1か月ごとの支給単位期間で、原則30日分（育休終了日を含む期間は終了日までの日数）を計算し、支給日数の通算180日までが67%、181日目以降が50%です。
              </p>
              <p className="mt-2 text-xs leading-relaxed text-gray-400">
                30日分の支給上限・下限は、67%期間が332,454円・64,380円、50%期間が248,100円・48,045円です。出生後休業支援給付金は28日分で上限60,205円・下限11,658円です。
              </p>
              <p className="mt-2 text-xs leading-relaxed text-gray-400">
                出生後休業支援給付金は、2025年4月開始。対象となる出生直後の期間中に本人が14日以上休業し、原則として配偶者も14日以上休業する場合、最大28日分を13%追加します。例外要件の該当性や必要書類は厚生労働省の簡易診断・ハローワークで確認してください。判断できない場合は「わからない」を選択し、金額を確定表示しないようにします。
              </p>
            </div>
          </details>

          <p className="mt-3 text-xs leading-relaxed text-gray-500">
            各給付の支給決定・申請時期と実際の振込時期は異なります。合計は入力条件を単純化した概算であり、休業期間が重なる日は産休・育休の双方に二重計上しません。給与・就業状況による調整、雇用保険の受給資格、延長要件等は審査していません。傷病手当金は計算対象外です。
          </p>
        </section>

        <section>
          <SectionTitle color="blue">計算方法・対象条件</SectionTitle>
          <Card className="space-y-4 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
            <div>
              <h3 className="mb-1 font-bold text-gray-900 dark:text-white">出産手当金の計算</h3>
              <p>支給開始日前12か月の標準報酬月額の平均を基礎に、日額（平均額÷30、10円未満四捨五入）×2/3で計算します。12か月未満では、継続した月の平均と32万円（2025年4月以降）の低い方を使用します。産前は単胎42日・多胎98日、産後は出産翌日から56日目まで。予定日より遅れた日数も支給期間に含めます。休業中の給与が手当日額を下回る場合は差額を見込み額に反映します。</p>
            </div>
            <div>
              <h3 className="mb-1 font-bold text-gray-900 dark:text-white">育児休業給付金の計算</h3>
              <p>原則、休業開始前6か月の賞与を除く総支給額÷180が休業開始時賃金日額です。日額上限・下限を適用し、育休開始日から暦の1か月ごとの支給単位期間（原則30日分）で計算します。給付率は、支給日数の通算180日までが67%、181日目以降が50%です。実際の申請は賃金台帳等に基づきハローワークが決定します。</p>
            </div>
            <div>
              <h3 className="mb-1 font-bold text-gray-900 dark:text-white">出生後休業支援給付金の計算</h3>
              <p>2025年4月から、本人が対象期間中に14日以上休業し、原則として配偶者も14日以上取得するなどの要件を満たす場合に、最大28日分を13%追加します。ひとり親等の法定例外があります。要件が不明な場合は金額を合計に加えません。</p>
            </div>
          </Card>
        </section>

        <AdSlot slot="result" context="ikukyu" />

        <section>
          <SectionTitle color="purple">よくある質問</SectionTitle>
          <Card className="space-y-4 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">育児休業給付金は誰が受給できますか？</h3>
              <p>雇用保険の被保険者が育児休業を取得し、休業開始前2年間に賃金支払基礎日数11日以上（または就業時間80時間以上）の月が12か月以上あるなどの要件を満たす場合が対象です。個人事業主は雇用保険の対象外です。</p>
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">会社から給与が出るとどうなりますか？</h3>
              <p>休業期間に対応する賃金額によって給付金が減額・不支給となる場合があります。この試算では出産手当金の給与調整のみを入力できます。育児休業中の給与調整は計算していません。</p>
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">傷病手当金も計算できますか？</h3>
              <p>傷病手当金は対象外です。出産手当金と傷病手当金は同時に満額受け取れず、支給額による調整があります。加入先の健康保険に確認してください。</p>
            </div>
          </Card>
        </section>

        <SimulatorGrid excludeId="ikukyu" />

        <p className="pb-4 text-center text-xs leading-relaxed text-gray-400 dark:text-gray-600">
          制度・金額の根拠：
          <a className="underline" href="https://www.kyoukaikenpo.or.jp/benefit/childbirth/001/" target="_blank" rel="noreferrer">協会けんぽ「出産手当金」</a>
          、
          <a className="underline" href="https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000135090_00001.html" target="_blank" rel="noreferrer">厚生労働省「育児休業等給付について」</a>
          、
          <a className="underline" href="https://www.mhlw.go.jp/stf/syussyougo_kanishindan_00001.html" target="_blank" rel="noreferrer">出生後休業支援給付金の簡易診断</a>
          をご確認ください。
        </p>
      </div>
    </Layout>
  );
}
