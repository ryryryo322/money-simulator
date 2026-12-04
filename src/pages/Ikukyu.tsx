import { useMemo, useState } from "react";
import Layout from "@/components/Layout";
import { Card, SectionTitle } from "@/components/ui";
import AdSlot from "@/components/AdSlot";
import SimulatorGrid from "@/components/SimulatorGrid";
import { calcIkukyu, type EligibilityAnswer, type IkukyuInputs } from "@/lib/ikukyu";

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

const answerLabels: Record<EligibilityAnswer, string> = {
  yes: "はい",
  no: "いいえ",
  unknown: "わからない",
};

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
      className={`flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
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
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={event => onChange(Math.min(max, Math.max(min, Number(event.target.value) || 0)))}
          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
        />
        <span className="shrink-0 text-sm text-gray-500">{unit}</span>
      </span>
      {help && <span className="mt-1 block text-xs leading-relaxed text-gray-400">{help}</span>}
    </label>
  );
}

function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="mb-4 block">
      <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
      <input
        type="date"
        value={value}
        onChange={event => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
      />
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
      <legend className="mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">{label}</legend>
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
      <p className="mt-1 text-xs leading-relaxed text-gray-400">{help}</p>
    </fieldset>
  );
}

export default function Ikukyu() {
  const [inputs, setInputs] = useState(initialInputs);
  const set = <K extends keyof IkukyuInputs>(key: K, value: IkukyuInputs[K]) =>
    setInputs(previous => ({ ...previous, [key]: value }));
  const result = useMemo(() => calcIkukyu(inputs), [inputs]);
  const fmtYen = (amount: number) => `${Math.round(amount).toLocaleString()}円`;
  const fmtDate = (date: string) => date ? new Date(`${date}T00:00:00`).toLocaleDateString("ja-JP") : "未入力";

  const supportStatus = result.supportEligibility === "eligible"
    ? "対象要件を満たす入力です"
    : result.supportEligibility === "ineligible"
      ? "入力条件では対象外です"
      : "要件を確認できないため金額は未確定です";
  const totalPendingMessage = result.periodIssue
    ?? (!inputs.actualBirthDate
      ? "実際の出生日が未入力のため、予定日を仮定した参考計算です。合計額は確定していません。"
      : "出生後休業支援給付金の要件が未確認のため、合計額は確定していません。");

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

        <section>
          <SectionTitle color="purple">出産手当金の入力</SectionTitle>
          <Card>
            <p className="mb-4 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
              出産手当金は健康保険の被保険者本人が対象です（被扶養者・国民健康保険の加入者は対象外）。直近12か月分の平均、または12か月未満の場合は継続した月数と平均を入力してください。
            </p>
            <fieldset className="mb-5">
              <legend className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">健康保険の被保険者本人ですか？</legend>
              <div className="flex gap-2">
                <ChoiceButton value="yes" selected={inputs.healthInsured ? "yes" : "no"} label="はい" onChange={() => set("healthInsured", true)} />
                <ChoiceButton value="no" selected={inputs.healthInsured ? "yes" : "no"} label="いいえ" onChange={() => set("healthInsured", false)} />
              </div>
            </fieldset>
            <NumberField
              label="標準報酬月額の平均"
              value={inputs.standardRemunerationAverage}
              min={0}
              max={1_390_000}
              step={1_000}
              unit="円／月"
              help="直近12か月の平均額を入力。12か月未満の場合は、継続した加入月数の平均額を入力します。"
              onChange={value => set("standardRemunerationAverage", value)}
            />
            <NumberField
              label="支給開始日前に継続して加入していた月数"
              value={inputs.standardRemunerationMonths}
              min={1}
              max={12}
              unit="か月"
              help="12か月未満の場合、平均額と32万円のいずれか低い額を計算基準にします（2025年4月以降の支給開始）。"
              onChange={value => set("standardRemunerationMonths", value)}
            />
            <DateField label="出産予定日" value={inputs.expectedBirthDate} onChange={value => set("expectedBirthDate", value)} />
            <DateField label="実際の出産日（未出産の場合は空欄）" value={inputs.actualBirthDate} onChange={value => set("actualBirthDate", value)} />
            <fieldset className="mb-5">
              <legend className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">多胎妊娠</legend>
              <div className="flex gap-2">
                <ChoiceButton value="no" selected={inputs.multiplePregnancy ? "yes" : "no"} label="単胎" onChange={() => set("multiplePregnancy", false)} />
                <ChoiceButton value="yes" selected={inputs.multiplePregnancy ? "yes" : "no"} label="多胎" onChange={() => set("multiplePregnancy", true)} />
              </div>
            </fieldset>
            <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">実際に産休を取得した期間</p>
            <DateField
              label="産休開始日（空欄は産前期間の開始日）"
              value={inputs.maternityLeaveStartDate}
              onChange={value => set("maternityLeaveStartDate", value)}
            />
            <DateField
              label="産休終了日（空欄は産後期間の終了日）"
              value={inputs.maternityLeaveEndDate}
              onChange={value => set("maternityLeaveEndDate", value)}
            />
            <p className="mb-4 text-xs leading-relaxed text-gray-400">
              産休の取得期間を連続した日付で入力します。法定の産前産後期間外の日付は出産手当金の支給日数に含めません。育休開始日は産後期間と入力した産休期間の翌日以降にしてください。
            </p>
            <NumberField
              label="休業中に給与が支払われた日数"
              value={inputs.salaryPaidDays}
              min={0}
              max={180}
              unit="日"
              help="給与支給日の出産手当金は、給与の日額が手当の日額を下回る場合に差額を支給する方法で概算します。"
              onChange={value => set("salaryPaidDays", value)}
            />
            <NumberField
              label="給与が支払われた日の給与日額"
              value={inputs.salaryPerPaidDay}
              min={0}
              max={100_000}
              step={100}
              unit="円／日"
              help="その期間に対応する給与の日額を入力してください。"
              onChange={value => set("salaryPerPaidDay", value)}
            />
          </Card>
        </section>

        <section>
          <SectionTitle color="blue">育児休業給付金の入力</SectionTitle>
          <Card>
            <NumberField
              label="休業開始前6か月の平均賃金（月額）"
              value={inputs.childcareAverageMonthlyWage}
              min={0}
              max={1_500_000}
              step={1_000}
              unit="円／月"
              help="税・社会保険料控除前の賃金。賞与を除く6か月の総支給額を6で割った額を入力します。"
              onChange={value => set("childcareAverageMonthlyWage", value)}
            />
            <NumberField
              label="育児休業の取得期間"
              value={inputs.childcareLeaveDays}
              min={0}
              max={730}
              unit="日"
              help="給付日数として入力。通常の育休のほか、要件を満たした延長期間を含めて最大2年まで試算できます。"
              onChange={value => set("childcareLeaveDays", value)}
            />
            <DateField
              label="育児休業の開始日（空欄は産後休業終了後を仮定）"
              value={inputs.childcareLeaveStartDate}
              onChange={value => set("childcareLeaveStartDate", value)}
            />
            <p className="mb-4 text-xs leading-relaxed text-gray-400">
              入力した育休日数を開始日から連続する期間として扱います。育休開始日が産後休業の計算期間または入力した産休期間と重なる場合は、例外要件を確認できないため日数・金額を未確定にします。
            </p>
            <p className="text-xs leading-relaxed text-gray-400">
              休業開始時賃金日額は、原則として休業開始前6か月の総支給額（賞与を除く）÷180です。2026年8月1日から2027年7月31日までの賃金日額上限は16,540円、下限は3,203円として計算します。育休開始から180日までは67%、181日目以降は50%です。
            </p>
            <p className="mt-2 text-xs leading-relaxed text-gray-400">
              30日分の支給上限・下限は、67%期間が332,454円・64,380円、50%期間が248,100円・48,045円です。出生後休業支援給付金は28日分で上限60,205円・下限11,658円です。
            </p>
          </Card>
        </section>

        <section>
          <SectionTitle color="orange">出生後休業支援給付金の要件確認</SectionTitle>
          <Card>
            <p className="mb-4 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
              2025年4月開始。対象となる出生直後の期間中に本人が14日以上休業し、原則として配偶者も14日以上休業する場合、最大28日分を13%追加します。配偶者が休業できない法定例外もあります。
            </p>
            <p className="mb-4 text-xs leading-relaxed text-gray-600 dark:text-gray-400">
              本人の対象期間内の育休日数は、出産予定日・出生日と育休開始日から算出します。実際の出生日を入力していない場合は要件を確定せず、合計額を未確定にします。
            </p>
            <AnswerField
              label="配偶者は対象期間に14日以上の育児休業を取得しますか？"
              value={inputs.spouseLeaveEligible}
              help="雇用保険の育児休業給付対象の休業、または公務員の育児休業など、制度上認められる取得を指します。"
              onChange={value => set("spouseLeaveEligible", value)}
            />
            <AnswerField
              label="配偶者の育休要件を免除する例外に該当しますか？"
              value={inputs.spouseRequirementException}
              help="配偶者がいない、子の親子関係がない、DVによる別居、無業、自営業・フリーランス、産後休業中、その他育休を取得できない法定事由が対象です。単なる職場都合は含みません。"
              onChange={value => set("spouseRequirementException", value)}
            />
            <p className="text-xs leading-relaxed text-gray-400">
              例外要件の該当性や必要書類は厚生労働省の簡易診断・ハローワークで確認してください。判断できない場合は「わからない」を選択し、金額を確定表示しないようにします。
            </p>
          </Card>
        </section>

        <section>
          <SectionTitle color="green">給付金の概算結果</SectionTitle>
          {result.periodIssue && (
            <p role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
              {result.periodIssue}
            </p>
          )}
          <div className="mb-4 rounded-2xl bg-gradient-to-r from-purple-500 to-pink-400 p-5 text-center">
            <p className="mb-1 text-xs font-medium text-white/80">3種類の給付金 合計見込み</p>
            <p className="text-3xl font-black text-white">
              {result.totalBenefit === null ? "要件確認後に算出" : fmtYen(result.totalBenefit)}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-white/80">
              {result.totalBenefit === null
                ? totalPendingMessage
                : "支給決定額・実際の振込時期を示すものではありません。"}
            </p>
          </div>
          <Card>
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
              <span className="text-gray-500">最初の180日（67%）</span>
              <span>{result.childcareFirstPeriodDays}日・{fmtYen(result.childcareFirstBenefit)}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-gray-100 py-2 text-sm dark:border-gray-800">
              <span className="text-gray-500">産休と重複しない育休日数</span>
              <span>{result.periodIssue ? "未確定" : `${result.childcareLeaveDays}日（${fmtDate(result.childcareLeaveStart)}〜${fmtDate(result.childcareLeaveEnd)}）`}</span>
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
              <p className="text-xs text-gray-400">休業開始時賃金日額×{result.supportDays}日（最大28日）×13%</p>
            )}
          </Card>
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
              <p>原則、休業開始前6か月の賞与を除く総支給額÷180が休業開始時賃金日額です。日額上限・下限を適用し、最初の180日は67%、181日目以降は50%で試算します。実際の申請は賃金台帳等に基づきハローワークが決定します。</p>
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
