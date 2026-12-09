import { Component, useMemo, useRef, useState, type ReactNode } from "react";
import Layout from "@/components/Layout";
import { Card, SectionTitle } from "@/components/ui";
import AdSlot from "@/components/AdSlot";
import SimulatorGrid from "@/components/SimulatorGrid";
import { calcIkukyu, type EligibilityAnswer, type IkukyuInputs } from "@/lib/ikukyu";
import {
  buildReceiptCalendar,
  DEFAULT_CHILDCARE_PAY_DAYS,
  type CalendarItem,
  type Insurer,
  type ReceiptCalendar,
} from "@/lib/ikukyuCalendar";
import { parseManYen } from "@/lib/ikukyuInput";
import {
  judgeSpouseRequirement,
  NO_SPECIAL_CIRCUMSTANCES,
  SPECIAL_CIRCUMSTANCE_LABELS,
  type SpecialCircumstances,
  type SpouseWork,
} from "@/lib/ikukyuSpouse";
import {
  buildIkukyuSchedule,
  buildMaternityTimeline,
  type BenefitKind,
  type BenefitSpan,
  type ApplicationBatch,
  type IkukyuSchedule,
  type MaternityTimeline,
} from "@/lib/ikukyuSchedule";

/* ------------------------------------------------------------------ */
/* 初期値（計算ロジック側の入力値は従来のまま）                          */
/* ------------------------------------------------------------------ */
const initialInputs: IkukyuInputs = {
  healthInsured: true,
  standardRemunerationAverage: 230_000,
  standardRemunerationMonths: 12,
  expectedBirthDate: "2027-01-15",
  actualBirthDate: "",
  multiplePregnancy: false,
  maternityLeaveStartDate: "",
  maternityLeaveEndDate: "",
  salaryPaidDays: 0,
  salaryPerPaidDay: 0,
  childcareAverageMonthlyWage: 230_000,
  childcareLeaveDays: 365,
  childcareLeaveStartDate: "",
  spouseLeaveEligible: "unknown",
  spouseRequirementException: "unknown",
};

const STANDARD_REMUNERATION_MAX = 1_390_000;
/** 万円入力の上限（円に直すと 1,500,000円 / 1,390,000円） */
const WAGE_MAX_MAN = 150;
const STANDARD_REMUNERATION_MAX_MAN = 139;
const LEAVE_DAY_PRESETS = [
  { days: 180, label: "180日" },
  { days: 365, label: "1年（365日）" },
  { days: 548, label: "約1年半（548日）" },
  { days: 730, label: "2年（730日）" },
] as const;

const answerLabels: Record<EligibilityAnswer, string> = {
  yes: "はい",
  no: "いいえ",
  unknown: "まだ分からない",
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
const isIsoDate = (date: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00Z`))) return false;
  const year = Number(date.slice(0, 4));
  return year >= 2000 && year <= 2100;
};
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

function ManField({
  label,
  text,
  onText,
  parsed,
  help,
}: {
  label: string;
  text: string;
  onText: (value: string) => void;
  parsed: { yen: number | null; error: string | null; clamped: boolean };
  help?: string;
}) {
  return (
    <label className="mb-4 block">
      <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
      <span className="flex items-center gap-2">
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          aria-invalid={parsed.error !== null}
          onChange={event => onText(event.target.value)}
          className={`w-full rounded-xl border bg-white px-3 py-2.5 text-base text-gray-900 dark:bg-gray-800 dark:text-white ${
            parsed.error ? "border-red-400" : "border-gray-200 dark:border-gray-700"
          }`}
        />
        <span className="shrink-0 text-sm text-gray-500">万円</span>
      </span>
      {parsed.error ? (
        <span role="alert" className="mt-1 block text-xs leading-relaxed text-red-600 dark:text-red-400">{parsed.error}</span>
      ) : parsed.yen !== null ? (
        <span className="mt-1 block text-xs text-gray-600 dark:text-gray-400">
          ＝ {parsed.yen.toLocaleString()}円{parsed.clamped ? "（上限として計算しています）" : ""}
        </span>
      ) : null}
      {help && <span className="mt-1 block text-xs leading-relaxed text-gray-500 dark:text-gray-400">{help}</span>}
    </label>
  );
}

function CheckField({
  label,
  checked,
  onChange,
  help,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  help?: string;
}) {
  return (
    <label className="mb-3 flex items-start gap-3 text-sm text-gray-700 dark:text-gray-300">
      <input
        type="checkbox"
        checked={checked}
        onChange={event => onChange(event.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 rounded border-gray-300"
      />
      <span className="min-w-0">
        {label}
        {help && <span className="mt-0.5 block text-xs leading-relaxed text-gray-500 dark:text-gray-400">{help}</span>}
      </span>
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

type TimelineStep = {
  key: string;
  label: string;
  date: string;
  notes?: string[];
  tone: "milestone" | "apply" | "pay";
};

type MaternityMode = "lump" | "split";

function buildMaternitySteps(
  timeline: MaternityTimeline,
  mode: MaternityMode,
  leaveStartNote: string,
  endsAtStatutory: boolean,
): TimelineStep[] {
  const partNotes = (part: { start: string; end: string; days: number; amount: number }, approximate: boolean) => [
    `対象期間：${fmtJaRange(part.start, part.end)}（${part.days}日）`,
    `支給見込額：${fmtYen(part.amount)}${approximate ? "（日数に応じた概算の按分）" : ""}`,
  ];
  const steps: TimelineStep[] = [
    { key: "start", label: "産前休業開始", date: fmtJaDate(timeline.leaveStart), notes: [leaveStartNote], tone: "milestone" },
    {
      key: "birth",
      label: timeline.birthIsExpected ? "出産予定日（実際の出産日が未入力のため）" : "出産日",
      date: fmtJaDate(timeline.birthDate),
      notes: ["出産日は産前の期間に含まれます。", ...(timeline.birthIsExpected ? ["実際の出産日が決まると、日付が変わります。"] : [])],
      tone: "milestone",
    },
  ];
  if (mode === "split" && timeline.prenatal) {
    steps.push({
      key: "apply-pre",
      label: "申請可能（産前分）",
      date: `${fmtJaDate(timeline.prenatal.earliestApply)}以降`,
      notes: [...partNotes(timeline.prenatal, timeline.splitIsApproximate), "産前の期間が終わった後に申請できます。"],
      tone: "apply",
    });
  }
  steps.push({
    key: "end",
    label: "産後休業終了",
    date: fmtJaDate(timeline.leaveEnd),
    notes: endsAtStatutory ? ["出産日の翌日から56日目まで"] : undefined,
    tone: "milestone",
  });
  if (mode === "lump") {
    steps.push({
      key: "apply-lump",
      label: "申請可能（まとめて申請）",
      date: `${fmtJaDate(timeline.lump.earliestApply)}以降`,
      notes: [...partNotes(timeline.lump, false), "産前・産後の期間がすべて終わった後に、1回で申請します。"],
      tone: "apply",
    });
  } else if (timeline.postnatal) {
    steps.push({
      key: "apply-post",
      label: "申請可能（産後分）",
      date: `${fmtJaDate(timeline.postnatal.earliestApply)}以降`,
      notes: [...partNotes(timeline.postnatal, timeline.splitIsApproximate), "産後休業が終わった後に申請できます。"],
      tone: "apply",
    });
  }
  steps.push({
    key: "pay",
    label: "支給",
    date: "申請・審査のあとに振込",
    notes: [
      "振込日は確定できません。加入先の健康保険の審査や、勤務先の手続きによって変わります。",
      "協会けんぽでは、審査の結果お支払い可能な場合、受付日から10営業日以内に支払うとされています（健康保険組合・共済は異なる場合があります）。",
    ],
    tone: "pay",
  });
  return steps;
}

function MaternityTimelineView({ steps }: { steps: TimelineStep[] }) {
  const dot: Record<TimelineStep["tone"], string> = {
    milestone: "border-purple-500 bg-white dark:bg-gray-900",
    apply: "border-purple-500 bg-purple-500",
    pay: "border-gray-400 bg-gray-300 dark:border-gray-500 dark:bg-gray-600",
  };
  return (
    <ol className="relative ml-2 border-l-2 border-purple-300 dark:border-purple-700">
      {steps.map(step => (
        <li key={step.key} className="relative pb-5 pl-6 last:pb-0">
          <span aria-hidden="true" className={`absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 ${dot[step.tone]}`} />
          <div className={step.tone === "apply" ? "rounded-xl border border-purple-200 bg-white p-3 dark:border-purple-800 dark:bg-gray-900" : ""}>
            <p className={`text-xs font-bold ${kindStyle.maternity.title}`}>{step.label}</p>
            <p className="break-words text-base font-black text-gray-900 dark:text-white">{step.date}</p>
            {step.notes?.map(note => (
              <p key={note} className="mt-0.5 text-xs leading-relaxed text-gray-600 dark:text-gray-400">{note}</p>
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}

function basisLabel(item: CalendarItem, payDays: number | null) {
  if (item.basisKind === "official-limit") return "協会けんぽの案内にもとづく目安";
  if (item.basisKind === "default-assumption") {
    return payDays !== null ? `申請から振込まで${payDays}日と仮定した目安` : "標準条件の仮定";
  }
  if (item.basisKind === "user-setting") {
    return payDays !== null ? `設定した「申請から振込まで${payDays}日」による目安` : "設定した日数による目安";
  }
  return "目安";
}

function ReceiptCalendarView({ calendar, payDays }: { calendar: ReceiptCalendar; payDays: number | null }) {
  return (
    <ol className="space-y-3">
      {calendar.months.map(month => {
        const hasAny = month.assigned.length > 0 || month.pending.length > 0;
        if (!hasAny) {
          return (
            <li key={month.key} className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-gray-200 px-4 py-2 text-xs text-gray-500 dark:border-gray-700 dark:text-gray-400">
              <span className="font-bold">{month.year}年{month.month}月</span>
              <span>受取見込みなし</span>
            </li>
          );
        }
        return (
          <li key={month.key} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900">
            <div className="px-4 pb-3 pt-4">
              <h4 className="text-xl font-black text-gray-900 dark:text-white">{month.year}年{month.month}月</h4>
              {month.assigned.length > 0 ? (
                <>
                  <p className="mt-1 break-words text-3xl font-black tabular-nums text-gray-900 dark:text-white">{fmtYen(month.total)}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{month.month}月の受取見込み合計（目安）</p>
                </>
              ) : (
                <p className="mt-1 text-lg font-black text-gray-400 dark:text-gray-500">受取見込みなし</p>
              )}
            </div>
            {month.assigned.length > 0 && (
              <ul className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-gray-800 dark:border-gray-800">
                {month.assigned.map(item => (
                  <li key={item.id} className={`flex items-start justify-between gap-3 border-l-4 px-4 py-3 ${kindStyle[item.kind].stripe}`}>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-bold ${kindStyle[item.kind].title}`}>
                        <span aria-hidden="true">{kindStyle[item.kind].icon} </span>{item.label}
                      </p>
                      <dl className="mt-1 space-y-0.5 text-xs leading-relaxed text-gray-600 dark:text-gray-400">
                        <div className="flex gap-2">
                          <dt className="w-16 shrink-0 font-bold">申請可能</dt>
                          <dd className="min-w-0">{fmtJaDate(item.applyFrom)}以降</dd>
                        </div>
                        <div className="flex gap-2">
                          <dt className="w-16 shrink-0 font-bold">受取見込み</dt>
                          <dd className="min-w-0">
                            {month.year}年{month.month}月ごろ（{basisLabel(item, payDays)}）
                            {item.monthMayVary ? "・前後の月になる可能性あり" : ""}
                            {item.approximate ? "・金額は概算" : ""}
                          </dd>
                        </div>
                        <div className="flex gap-2">
                          <dt className="w-16 shrink-0 font-bold">振込時期</dt>
                          <dd className="min-w-0">
                            {item.kind === "maternity"
                              ? "未確定（申請・審査後に決まります）"
                              : "未確定（勤務先の申請時期や審査状況によって前後します）"}
                          </dd>
                        </div>
                      </dl>
                    </div>
                    <p className="shrink-0 text-xl font-black tabular-nums text-gray-900 dark:text-white">{fmtYen(item.amount)}</p>
                  </li>
                ))}
              </ul>
            )}
            {month.pending.length > 0 && (
              <ul className="divide-y divide-amber-100 border-t border-amber-200 bg-amber-50 dark:divide-amber-900 dark:border-amber-900 dark:bg-amber-900/10">
                {month.pending.map(item => (
                  <li key={item.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                          <span aria-hidden="true">{kindStyle[item.kind].icon} </span>{item.label}
                        </p>
                        <p className="text-xs text-amber-800 dark:text-amber-300">申請可能：{fmtJaDate(item.applyFrom)}以降</p>
                        <p className="text-xs text-amber-800 dark:text-amber-300">受取時期：未確定（申請・審査後）</p>
                      </div>
                      <p className="shrink-0 text-base font-bold tabular-nums text-amber-900 dark:text-amber-200">{fmtYen(item.amount)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* ページ本体                                                           */
/* ------------------------------------------------------------------ */
function IkukyuPage() {
  const [inputs, setInputs] = useState(initialInputs);
  const [separateRemuneration, setSeparateRemuneration] = useState(false);
  const [childcareEndDate, setChildcareEndDate] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [maternityMode, setMaternityMode] = useState<MaternityMode>("lump");
  const [wageMan, setWageMan] = useState("23");
  const [standardMan, setStandardMan] = useState("23");
  const [spouseWork, setSpouseWork] = useState<SpouseWork | "">("");
  const [spouseLeaveStart, setSpouseLeaveStart] = useState("");
  const [spouseLeaveEnd, setSpouseLeaveEnd] = useState("");
  const [specials, setSpecials] = useState<SpecialCircumstances>({ ...NO_SPECIAL_CIRCUMSTANCES });
  const [specialOpen, setSpecialOpen] = useState(false);
  const spouseRef = useRef<HTMLDivElement>(null);
  const [insurer, setInsurer] = useState<Insurer>("kyokai");
  const [payDaysText, setPayDaysText] = useState(String(DEFAULT_CHILDCARE_PAY_DAYS));
  const [payDaysIsDefault, setPayDaysIsDefault] = useState(true);
  const resultRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const set = <K extends keyof IkukyuInputs>(key: K, value: IkukyuInputs[K]) =>
    setInputs(previous => ({ ...previous, [key]: value }));

  // 「標準報酬月額を別に入力」しない場合は、休業前の月給と同額で計算する（画面にも明記）
  const wage = useMemo(() => parseManYen(wageMan, WAGE_MAX_MAN), [wageMan]);
  const standardParsed = useMemo(() => parseManYen(standardMan, STANDARD_REMUNERATION_MAX_MAN), [standardMan]);
  const spouse = useMemo(
    () => judgeSpouseRequirement({
      work: spouseWork,
      employeeLeave: inputs.spouseLeaveEligible,
      spouseLeaveStart,
      spouseLeaveEnd,
      specials,
      expectedBirthDate: inputs.expectedBirthDate,
      actualBirthDate: inputs.actualBirthDate,
    }),
    [spouseWork, inputs.spouseLeaveEligible, spouseLeaveStart, spouseLeaveEnd, specials, inputs.expectedBirthDate, inputs.actualBirthDate],
  );
  // 入力欄は万円単位。計算ロジックには、従来どおり円単位の数値を渡す
  const inputsReady = wage.yen !== null && (!separateRemuneration || standardParsed.yen !== null);
  const baseInputs = useMemo<IkukyuInputs>(
    () => ({
      ...inputs,
      childcareAverageMonthlyWage: wage.yen ?? 0,
      standardRemunerationAverage: separateRemuneration
        ? (standardParsed.yen ?? 0)
        : Math.min(wage.yen ?? 0, STANDARD_REMUNERATION_MAX),
      spouseLeaveEligible: spouse.leaveEligible,
      spouseRequirementException: spouse.exception,
    }),
    [inputs, wage.yen, standardParsed.yen, separateRemuneration, spouse.leaveEligible, spouse.exception],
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
  const maternityTimeline = useMemo(
    () => buildMaternityTimeline(result, calcInputs.salaryPaidDays),
    [result, calcInputs.salaryPaidDays],
  );
  const payDaysParsed = useMemo(() => {
    const text = payDaysText.trim();
    if (text === "") return { days: null as number | null, error: null as string | null };
    if (!/^\d{1,3}$/.test(text) || Number(text) > 120) {
      return { days: null, error: "0〜120の整数で入力してください。入力が正しくない間は、受取時期を未確定として扱います。" };
    }
    return { days: Number(text), error: null };
  }, [payDaysText]);
  const calendar = useMemo(
    () => buildReceiptCalendar(result, schedule?.batches ?? [], maternityTimeline, maternityMode, {
      insurer,
      childcarePayDays: payDaysParsed.days,
      childcarePayDaysIsDefault: payDaysIsDefault,
    }),
    [result, schedule, maternityTimeline, maternityMode, insurer, payDaysParsed.days, payDaysIsDefault],
  );
  const maternityLeaveStartNote = result.maternityLeaveStartAssumed
    ? "産休の開始日が未入力のため、予定日を基準にした産前休業の開始日と仮定しています。"
    : inputs.maternityLeaveStartDate
      ? "入力した産休の開始日です。"
      : `産前期間の最初の日（出産日以前${inputs.multiplePregnancy ? 98 : 42}日）です。`;


  // 出生後休業支援給付金の「対象外」理由（getSupportEligibility の判定順に合わせた表示用）
  const supportIneligibleReason = result.childcareLeaveDays <= 0
    ? "育休を取得しない入力のため対象外です。"
    : result.supportDays < 14
      ? "対象期間内の育休が14日未満のため対象外です。"
      : "配偶者の要件を満たさない入力のため対象外です（配偶者が育休を取れない法令上の特別な事情があれば変わります）。";

  const scrollToResult = () => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const changeSpouseWork = (value: SpouseWork | "") => {
    setSpouseWork(value);
    set("spouseLeaveEligible", "unknown");
    setSpouseLeaveStart("");
    setSpouseLeaveEnd("");
  };
  const changeEmployeeLeave = (value: EligibilityAnswer) => {
    set("spouseLeaveEligible", value);
    if (value !== "yes") {
      setSpouseLeaveStart("");
      setSpouseLeaveEnd("");
    }
  };
  const scrollToSpouse = () => spouseRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const openSpecial = () => {
    setSpecialOpen(true);
    window.setTimeout(() => spouseRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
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
            産休・育休でもらえるお金の計算シミュレーター
          </h1>
          <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
            出産予定日や実際の出産日、休業前の給与（月額）などから、産休中の出産手当金、育休中の育児休業給付金、出生後休業支援給付金を概算します。給付金ごとの金額と月別の受取見込み、申請時期・受取時期の目安を確認できます。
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
                : `育児休業給付金の対象期間の始まりです。空欄は産後休業の翌日（${isIsoDate(defaultChildcareStart) ? fmtJaDate(defaultChildcareStart) : "出産予定日を入力してください"}）として計算します。産休の日付は、法定の期間と違う場合だけ詳細設定で入力します。`}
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
            <ManField
              label="休業前の給与（月額・税や社会保険料を引く前）"
              text={wageMan}
              onText={setWageMan}
              parsed={wage}
              help={separateRemuneration
                ? "各給付金の日額を計算するために使います。「23」や「23.5」のように万円で入力します。休業開始前6か月の平均（賞与を除く）です。"
                : "各給付金の日額を計算するために使います。「23」や「23.5」のように万円で入力します。休業開始前6か月の平均（賞与を除く）で、標準報酬月額も同額として計算します。"}
            />

            {/* 配偶者の働き方 */}
            <div ref={spouseRef} className="mb-4 scroll-mt-4 border-t border-gray-100 pt-5 dark:border-gray-800">
              <p className="mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">配偶者の働き方</p>
              <p className="mb-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                出生後休業支援給付金（最大28日分を13%上乗せ）の、配偶者の要件を判定するために使います。
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                <ChoiceButton<SpouseWork | ""> value="employee" selected={spouseWork} label="会社員・公務員" onChange={changeSpouseWork} />
                <ChoiceButton<SpouseWork | ""> value="self" selected={spouseWork} label="個人事業主・フリーランス" onChange={changeSpouseWork} />
                <ChoiceButton<SpouseWork | ""> value="none" selected={spouseWork} label="無職・専業主婦（夫）" onChange={changeSpouseWork} />
              </div>

              {spouseWork === "employee" && (
                <div className="mt-4">
                  <AnswerField
                    label="配偶者は、出生後8週間以内の対象期間に、14日以上の育児休業を取得しますか？"
                    value={inputs.spouseLeaveEligible}
                    help="対象期間は、出産日と予定日の早い日から、遅い日の8週間後の翌日までです。「はい」の場合は、次の期間で日数を確認します。"
                    onChange={changeEmployeeLeave}
                  />
                  {inputs.spouseLeaveEligible === "yes" && (
                    <div>
                      {spouse.window && (
                        <p className="mb-3 text-xs leading-relaxed text-gray-600 dark:text-gray-400">
                          配偶者の対象期間：{fmtJaDate(spouse.window.start)}〜{fmtJaDate(spouse.window.end)}
                          {inputs.actualBirthDate ? "" : "（出産予定日をもとにした目安）"}
                        </p>
                      )}
                      <DateField
                        label="配偶者の育休の開始日"
                        value={spouseLeaveStart}
                        help="対象期間内に通算14日以上になるかを確認するために使います。"
                        onChange={setSpouseLeaveStart}
                      />
                      <DateField
                        label="配偶者の育休の終了日"
                        value={spouseLeaveEnd}
                        onChange={setSpouseLeaveEnd}
                      />
                      {spouse.periodNotice && (
                        <p role="status" className="-mt-2 mb-3 text-xs text-amber-800 dark:text-amber-300">{spouse.periodNotice}</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 該当する特別な事情（折りたたみ） */}
              <details
                open={specialOpen}
                onToggle={event => setSpecialOpen(event.currentTarget.open)}
                className="mt-4 rounded-xl border border-gray-200 dark:border-gray-700"
              >
                <summary className="cursor-pointer select-none px-3 py-2.5 text-sm font-medium text-gray-800 dark:text-gray-200">
                  該当する特別な事情がある場合
                  <span className="block text-xs font-normal text-gray-500 dark:text-gray-400">
                    配偶者の育休が要件にならない、法令上の例外
                  </span>
                </summary>
                <div className="border-t border-gray-100 px-3 pb-1 pt-3 dark:border-gray-800">
                  <p className="mb-3 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                    当てはまるものだけ選んでください。個人事業主・フリーランスや無職の配偶者は、上の選択で自動的に判定するため、ここには出てきません。
                  </p>
                  <CheckField
                    label={SPECIAL_CIRCUMSTANCE_LABELS.noSpouse}
                    checked={specials.noSpouse}
                    onChange={value => setSpecials(previous => ({ ...previous, noSpouse: value }))}
                  />
                  <CheckField
                    label={SPECIAL_CIRCUMSTANCE_LABELS.noLegalParent}
                    checked={specials.noLegalParent}
                    onChange={value => setSpecials(previous => ({ ...previous, noLegalParent: value }))}
                  />
                  <CheckField
                    label={SPECIAL_CIRCUMSTANCE_LABELS.dvSeparation}
                    checked={specials.dvSeparation}
                    onChange={value => setSpecials(previous => ({ ...previous, dvSeparation: value }))}
                    help="本人が配偶者から暴力を受けて別居している場合に限ります。"
                  />
                  <CheckField
                    label={SPECIAL_CIRCUMSTANCE_LABELS.spousePostpartum}
                    checked={specials.spousePostpartum}
                    onChange={value => setSpecials(previous => ({ ...previous, spousePostpartum: value }))}
                  />
                  <CheckField
                    label={SPECIAL_CIRCUMSTANCE_LABELS.otherLegal}
                    checked={specials.otherLegal}
                    onChange={value => setSpecials(previous => ({ ...previous, otherLegal: value }))}
                    help="例：日々雇用の人、労使協定で育休の申出を拒まれた人、公務員で育休が承認されない人、雇用保険の被保険者でない人（共済組合員の公務員を除く）、雇用保険の加入期間が1年未満の人、配偶者の勤務先の育休が有給で育児休業給付を受けられない人など（厚生労働省Q&A Q38）。"
                  />
                  <p className="mb-3 rounded-lg bg-gray-50 p-2.5 text-xs leading-relaxed text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                    次は例外ではありません：単なる別居、単身赴任、住民票上の別世帯、配偶者の仕事が忙しい、会社の都合で休めない。
                  </p>
                </div>
              </details>

              {/* 配偶者要件の判定結果 */}
              <div
                className={`mt-4 rounded-xl border p-3 text-xs leading-relaxed ${
                  spouse.status === "satisfied"
                    ? "border-green-200 bg-green-50 text-green-900 dark:border-green-800 dark:bg-green-900/20 dark:text-green-200"
                    : spouse.status === "not_satisfied"
                      ? "border-gray-300 bg-gray-50 text-gray-800 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
                      : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200"
                }`}
              >
                <p className="font-bold">
                  【配偶者要件の判定】
                  {spouse.status === "satisfied" ? "判定済み（要件を満たす扱い）" : spouse.status === "not_satisfied" ? "判定済み（要件を満たさない）" : "未確定"}
                </p>
                <p className="mt-1">{spouse.headline}</p>
                {spouse.cautions.map(caution => (
                  <p key={caution} className="mt-1">【注意】{caution}</p>
                ))}
                {spouse.status === "not_satisfied" && !specialOpen && (
                  <button
                    type="button"
                    onClick={openSpecial}
                    className="mt-2 rounded-lg border border-gray-400 bg-white px-3 py-2 text-xs font-bold text-gray-800 dark:border-gray-500 dark:bg-gray-900 dark:text-gray-200"
                  >
                    特別な事情に当てはまるか確認する
                  </button>
                )}
              </div>
            </div>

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
              詳細設定（個別の条件）
              <span className="mt-0.5 block text-xs font-normal text-gray-500 dark:text-gray-400">
                健康保険・多胎・産休の日付・標準報酬月額・休業中の給与・育休の日数
              </span>
            </summary>
            <div className="border-t border-gray-100 px-4 pb-2 pt-4 dark:border-gray-800">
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
                      setStandardMan(wageMan);
                    }}
                  />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                  出産手当金の日額の基準になる、健康保険上の月額です。月給と大きく違う場合は別に入力してください。
                </p>
              </fieldset>
              {separateRemuneration && (
                <ManField
                  label="標準報酬月額の平均"
                  text={standardMan}
                  onText={setStandardMan}
                  parsed={standardParsed}
                  help="直近12か月の平均額を万円で入力します（例：22万円、24.5万円）。12か月未満の場合は、継続した加入月数の平均額です。"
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
          {!inputsReady ? (
            <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
              {wage.yen === null
                ? "休業前の給与を万円単位で入力すると、結果が表示されます（例：23 や 23.5）。"
                : "標準報酬月額を万円単位で入力すると、結果が表示されます。"}
            </p>
          ) : (
          <>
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
            <p className="mt-3 text-center text-xs leading-relaxed text-white/80">
              {result.totalBenefit === null
                ? totalPendingMessage
                : "支給決定額・実際の振込時期を示すものではありません。"}
            </p>
          </div>

          {/* 2. 月別受取見込みカレンダー */}
          <div className="mt-6 rounded-2xl border-2 border-purple-300 bg-white p-4 dark:border-purple-700 dark:bg-gray-900">
            <h3 className="text-lg font-black text-gray-900 dark:text-white">月別受取見込み</h3>
            <ul className="mt-2 space-y-1 text-xs leading-relaxed text-gray-700 dark:text-gray-300">
              <li><span className="font-bold">① 申請可能</span>：制度上、申請できるようになる時期です（公式の条件にもとづく目安）。</li>
              <li><span className="font-bold">② 受取見込み月</span>：標準的な条件を仮定した目安です。公式の保証ではありません。</li>
              <li><span className="font-bold">③ 実際の振込時期</span>：申請・審査によって決まり、確定できません。</li>
            </ul>
            <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs leading-relaxed text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
              <p className="font-bold">②に使っている前提</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                <li>申請できる日に、勤務先がすぐ申請したと仮定します。</li>
                <li>
                  育児休業給付金・出生後休業支援給付金：
                  {payDaysParsed.days !== null
                    ? `申請から振込まで${payDaysParsed.days}日と仮定（${payDaysIsDefault ? "初期値" : "設定した値"}）。`
                    : "申請から振込までの日数が未設定のため、受取月は未確定にしています。"}
                </li>
                <li>
                  出産手当金：
                  {insurer === "kyokai"
                    ? "協会けんぽの案内（審査後、受付日から10営業日以内に支払い）にもとづきます。月をまたぐ場合は未確定にします。"
                    : "協会けんぽ以外のため、処理期間が分からず、受取月は未確定にしています。"}
                </li>
              </ul>
              {payDaysIsDefault && payDaysParsed.days !== null && (
                <p className="mt-2 text-gray-600 dark:text-gray-400">
                  {payDaysParsed.days}日の根拠：公式に示されているのは、支給決定から振込まで概ね1週間程度という点だけです。申請から支給決定までは、民間の解説で2〜4週間とされることが多く、合わせた中間の値を初期値にしています。公式の保証ではありません。
                </p>
              )}
              <p className="mt-2 text-gray-600 dark:text-gray-400">変更は、下の「受取時期の設定」でできます。</p>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-green-50 p-2 dark:bg-green-900/20">
                <dt className="text-[11px] text-green-900 dark:text-green-200">受取見込み月を仮定できる分</dt>
                <dd className="break-words text-base font-black tabular-nums text-green-900 dark:text-green-100">{fmtYen(calendar.assignedTotal)}</dd>
              </div>
              <div className="rounded-xl bg-amber-50 p-2 dark:bg-amber-900/20">
                <dt className="text-[11px] text-amber-900 dark:text-amber-200">受取時期が未確定の分</dt>
                <dd className="break-words text-base font-black tabular-nums text-amber-900 dark:text-amber-100">{fmtYen(calendar.unfixedTotal)}</dd>
              </div>
              <div className="rounded-xl bg-gray-100 p-2 dark:bg-gray-800">
                <dt className="text-[11px] text-gray-700 dark:text-gray-300">総額（見込み＋未確定）</dt>
                <dd className="break-words text-base font-black tabular-nums text-gray-900 dark:text-white">{fmtYen(calendar.grandTotal)}</dd>
                <dd className="text-[10px] text-gray-600 dark:text-gray-400">受取時期が未確定の分を含みます</dd>
              </div>
            </dl>
            {maternityTimeline && (
              <div className="mt-3">
                <p className="mb-1 text-xs font-medium text-gray-700 dark:text-gray-300">出産手当金の申請方法</p>
                <div className="flex gap-2">
                  <ChoiceButton<MaternityMode> value="lump" selected={maternityMode} label="まとめて申請" onChange={setMaternityMode} />
                  <ChoiceButton<MaternityMode> value="split" selected={maternityMode} label="分けて申請" onChange={setMaternityMode} />
                </div>
              </div>
            )}
            <div className="mt-4">
              {calendar.months.length > 0 ? (
                <ReceiptCalendarView calendar={calendar} payDays={payDaysParsed.days} />
              ) : (
                <p className="rounded-xl border border-gray-200 p-3 text-sm text-gray-600 dark:border-gray-700 dark:text-gray-400">
                  表示できる給付金がありません。入力内容を確認してください。
                </p>
              )}
            </div>
            <details className="mt-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <summary className="cursor-pointer select-none px-3 py-2.5 text-xs font-medium text-gray-700 dark:text-gray-300">
                受取時期の設定（任意）
              </summary>
              <div className="border-t border-gray-100 px-3 pb-3 pt-3 dark:border-gray-800">
                <fieldset className="mb-4">
                  <legend className="mb-2 text-xs font-medium text-gray-700 dark:text-gray-300">加入している健康保険</legend>
                  <div className="flex gap-2">
                    <ChoiceButton<Insurer> value="kyokai" selected={insurer} label="協会けんぽ" onChange={setInsurer} />
                    <ChoiceButton<Insurer> value="other" selected={insurer} label="健保組合・共済など" onChange={setInsurer} />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                    協会けんぽは、審査の結果お支払い可能なら、受付日から10営業日以内に支払うとしています。それ以外は処理期間が分からないため、出産手当金の受取時期を未確定にします。
                  </p>
                </fieldset>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">育児休業給付金・出生後休業支援給付金：申請から振込までの日数</span>
                  <span className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={payDaysText}
                      onChange={event => {
                        setPayDaysText(event.target.value);
                        setPayDaysIsDefault(false);
                      }}
                      placeholder="未入力"
                      className="w-28 rounded-xl border border-gray-200 bg-white px-3 py-2 text-base text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                    />
                    <span className="text-sm text-gray-500">日</span>
                    {!payDaysIsDefault && (
                      <button
                        type="button"
                        onClick={() => {
                          setPayDaysText(String(DEFAULT_CHILDCARE_PAY_DAYS));
                          setPayDaysIsDefault(true);
                        }}
                        className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-bold text-gray-700 dark:border-gray-600 dark:text-gray-300"
                      >
                        初期値（{DEFAULT_CHILDCARE_PAY_DAYS}日）に戻す
                      </button>
                    )}
                  </span>
                  {payDaysParsed.error && <span role="alert" className="mt-1 block text-xs text-red-600 dark:text-red-400">{payDaysParsed.error}</span>}
                  <span className="mt-1 block text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                    公式に保証された日数ではありません。初期値は標準的な仮定です。勤務先やハローワークで確認した日数があれば入力してください。空欄にすると、根拠がないものとして受取月を割り当てず、未確定にします。
                  </span>
                </label>
              </div>
            </details>
          </div>

          {/* 3. 未確定の受取見込み額 */}
          {calendar.unfixedTotal > 0 && (
            <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
              <p className="text-sm font-black">受取時期が未確定の金額：{fmtYen(calendar.unfixedTotal)}</p>
              <p className="mt-1 text-xs leading-relaxed">月別の合計には入れていません。申請できる時期は分かりますが、振込時期は申請・審査後に決まります。</p>
              <ul className="mt-2 space-y-1.5 text-xs">
                {calendar.items.filter(item => item.payMonth === null).map(item => (
                  <li key={item.id} className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0">{item.label}<span className="block text-[11px] opacity-80">申請可能：{fmtJaDate(item.applyFrom)}以降</span><span className="block text-[11px] opacity-80">{item.unfixedReason}</span></span>
                    <span className="shrink-0 font-bold tabular-nums">{fmtYen(item.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 4. 給付金ごとの内訳 */}
          <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
            <h3 className="mb-2 text-sm font-black text-gray-900 dark:text-white">給付金ごとの内訳</h3>
            <ul className="space-y-1.5 text-sm text-gray-900 dark:text-white">
              <li className="flex items-baseline justify-between gap-3">
                <span className={kindStyle.maternity.title}><span aria-hidden="true">{kindStyle.maternity.icon} </span>{kindStyle.maternity.name}</span>
                <span className="font-bold tabular-nums">
                  {!inputs.healthInsured ? "対象外" : result.maternityLeaveStartAssumed ? `約${fmtYen(result.maternityBenefit)}（概算）` : fmtYen(result.maternityBenefit)}
                </span>
              </li>
              <li className="flex items-baseline justify-between gap-3">
                <span className={kindStyle.childcare.title}><span aria-hidden="true">{kindStyle.childcare.icon} </span>{kindStyle.childcare.name}</span>
                <span className="font-bold tabular-nums">{result.periodIssue ? "未確定" : fmtYen(result.childcareBenefit)}</span>
              </li>
              <li className="flex items-baseline justify-between gap-3">
                <span className={kindStyle.support.title}><span aria-hidden="true">{kindStyle.support.icon} </span>{kindStyle.support.name}</span>
                <span className="font-bold tabular-nums">
                  {result.periodIssue || result.supportEligibility === "unknown"
                    ? "未確定"
                    : result.supportEligibility === "ineligible" ? "対象外" : fmtYen(result.supportBenefit ?? 0)}
                </span>
              </li>
            </ul>
            {schedule && <Timeline spans={schedule.spans} />}
          </div>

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

                {maternityTimeline && (
                  <div className="mt-5 border-t border-purple-200 pt-4 dark:border-purple-800">
                    <h4 className="mb-2 text-sm font-black text-gray-900 dark:text-white">出産手当金の受給スケジュール</h4>
                    <div className="mb-2 flex gap-2">
                      <ChoiceButton<MaternityMode> value="lump" selected={maternityMode} label="まとめて申請" onChange={setMaternityMode} />
                      <ChoiceButton<MaternityMode> value="split" selected={maternityMode} label="分けて申請" onChange={setMaternityMode} />
                    </div>
                    <p className="mb-4 text-xs leading-relaxed text-gray-600 dark:text-gray-400">
                      {maternityMode === "lump"
                        ? "産前・産後の全期間が終わってから、1回で申請する場合です。"
                        : "産前分と産後分に分けて申請する場合です。分けて申請しても、勤務先（事業主）の証明は申請のたびに必要です。"}
                    </p>
                    <MaternityTimelineView
                      steps={buildMaternitySteps(
                        maternityTimeline,
                        maternityMode,
                        maternityLeaveStartNote,
                        maternityTimeline.leaveEnd === result.maternityPeriodEnd,
                      )}
                    />
                    <p className="mt-4 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                      申請できる日は、対象期間が終わった翌日からの目安です。実際の申請時期は、勤務先や加入先の健康保険の手続きによって異なります。育児休業給付金とは別の申請です。
                    </p>
                  </div>
                )}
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
                  {kindStyle.support.name}は、{!actualProvided ? "実際の出産日が未入力のため" : "配偶者の要件が未確定のため"}、金額に含めていません。
                  対象になる場合は、第1回の金額に加わります（対象期間の目安：{fmtJaDate(result.supportPeriodStart)}〜{fmtJaDate(result.supportPeriodEnd)}）。
                </p>
                {actualProvided && (
                  <button
                    type="button"
                    onClick={scrollToSpouse}
                    className="mt-2 rounded-lg bg-orange-500 px-3 py-2 text-xs font-bold text-white"
                  >
                    配偶者の条件を入力する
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
          </>
          )}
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
              <h3 className="font-bold text-gray-900 dark:text-white">産休中・育休中はいくらもらえますか？</h3>
              <p>出産手当金は健康保険上の標準報酬月額や支給対象日数、休業中の給与などで変わります。育児休業給付金は休業開始前の賃金や支給対象日数などで変わります。このシミュレーターでは入力条件に応じた各給付金の概算額と月別受取見込みを表示します。詳しい算式は上の「計算方法・対象条件」をご確認ください。</p>
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">出産手当金と育児休業給付金は何が違いますか？</h3>
              <p>出産手当金は健康保険の給付で、育児休業給付金は雇用保険の給付です。対象となる休業期間や受給要件が異なります。それぞれの計算方法と対象条件は上の説明をご確認ください。</p>
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">給付金はいつ振り込まれますか？</h3>
              <p>結果に表示される月別受取見込みや申請時期は目安です。実際の振込時期は申請や審査の状況、勤務先・加入先の手続きによって異なるため、具体的な時期は勤務先や加入先にご確認ください。</p>
            </div>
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
              <p>傷病手当金はこのシミュレーターの計算対象外です。受給の可否や出産手当金との関係は、加入先の健康保険にご確認ください。</p>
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

/**
 * 予期しないエラーが起きても、画面が真っ白にならないようにする保護。
 * 入力をやり直すボタンで、入力内容を初期状態に戻して再表示する。
 */
class IkukyuErrorBoundary extends Component<{ children: ReactNode; onReset: () => void }, { failed: boolean }> {
  override state: { failed: boolean } = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    console.error("育休シミュレーターでエラーが発生しました:", error);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Layout title="育児休業給付金シミュレーター" hasPageHeading>
        <div className="space-y-4">
          <h1 className="text-xl font-black leading-snug text-gray-900 dark:text-white">育児休業給付金シミュレーター</h1>
          <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
            表示中にエラーが起きました。入力内容を初期状態に戻して、もう一度お試しください。
          </p>
          <button
            type="button"
            onClick={this.props.onReset}
            className="w-full rounded-xl bg-brand-500 px-4 py-3 text-sm font-bold text-white"
          >
            入力をやり直す
          </button>
        </div>
      </Layout>
    );
  }
}

export default function Ikukyu() {
  const [resetKey, setResetKey] = useState(0);
  return (
    <IkukyuErrorBoundary key={resetKey} onReset={() => setResetKey(key => key + 1)}>
      <IkukyuPage />
    </IkukyuErrorBoundary>
  );
}
