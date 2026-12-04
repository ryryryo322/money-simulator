// ============================================
// ふるさと納税シミュレーター
// /furusato
// ============================================

import { useState, useMemo } from "react";
import Layout from "@/components/Layout";
import { Card, SectionTitle, SliderInput, StatRow } from "@/components/ui";
import AdSlot from "@/components/AdSlot";
import SimulatorGrid from "@/components/SimulatorGrid";
import { useSimulatorStore } from "@/store/simulatorStore";
import type { FurusatoInputs } from "@/types/furusato";
import { calcFurusato } from "@/lib/furusato";

// ── トグルボタン ─────────────────────────────

const ToggleBtn = ({
  active, onClick, children,
}: { active: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button
    onClick={onClick}
    className={`flex-1 py-2 rounded-xl text-sm font-medium border transition-colors ${
      active
        ? "bg-brand-500 text-white border-brand-500"
        : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700"
    }`}
  >
    {children}
  </button>
);

// ── FAQ ──────────────────────────────────────

const FAQ_LIST = [
  {
    q: "ふるさと納税の「実質2,000円」とは？",
    a: "ふるさと納税をすると、寄付額から2,000円を引いた金額が所得税の還付と住民税の控除で戻ってきます。つまり何万円寄付しても自己負担は2,000円だけになる仕組みです（控除上限額内の場合）。",
  },
  {
    q: "控除上限額を超えて寄付したらどうなる？",
    a: "控除上限額は、自己負担が原則2,000円に収まる寄付額の目安です。超過後も所得税・住民税の控除が一部続く場合がありますが、各控除の上限や税額を超えて控除されず、差額は自己負担になります。",
  },
  {
    q: "ワンストップ特例とは？",
    a: "確定申告をしなくても寄付先の自治体に申請書を送るだけで控除が受けられる制度です。寄付先が5自治体以内で、確定申告の必要がない給与所得者が利用できます。",
  },
  {
    q: "いつまでに寄付すればいい？",
    a: "その年の1月1日〜12月31日の寄付が対象です。年末（特に12月末）は注文が集中するので余裕を持って行いましょう。",
  },
  {
    q: "副業収入がある場合は？",
    a: "副業の内容や金額によって確定申告が必要になる場合があります。確定申告をする場合はワンストップ特例が無効になるため、寄付分も確定申告に含めてください。",
  },
] as const;

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-gray-100 dark:border-gray-800 last:border-0">
      <button
        onClick={() => setOpen(!open)}
        className="w-full text-left py-3 flex justify-between items-center gap-2"
      >
        <span className="text-sm font-medium text-gray-800 dark:text-gray-200">{q}</span>
        <span className="text-gray-400 text-lg flex-shrink-0">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed pb-3">{a}</p>
      )}
    </div>
  );
}

// ── メインコンポーネント ──────────────────────

export default function Furusato() {
  // Zustandストアから状態を取得（ページ移動しても値が保持される／ホームの一括反映にも対応）
  const { furusato: inp, setFurusatoInp } = useSimulatorStore();
  const set = setFurusatoInp;

  const result = useMemo(() => calcFurusato(inp), [inp]);

  const fmtM = (n: number) => `${n.toLocaleString()}万円`;
  const fmtYen = (amountInMan: number) => `${Math.round(amountInMan * 10_000).toLocaleString()}円`;

  return (
    <Layout title="ふるさと納税シミュレーター" hasPageHeading>
      <div className="space-y-10">

        {/* ヘッダー */}
        <div className="py-2">
          <h1 className="mb-2 text-xl font-black leading-snug text-gray-900 dark:text-white">
            ふるさと納税シミュレーター
            <span className="block text-brand-500">控除上限額を計算・シミュレーション</span>
          </h1>
          <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
            給与収入または事業収入、経費、扶養などを入力して、ふるさと納税の控除上限額と税控除の目安を試算します。所得税は令和8年分（2026年分）の制度を基準にしています。
          </p>
        </div>

        {/* 入力 */}
        <section>
          <SectionTitle color="orange">👤 あなたの情報</SectionTitle>
          <Card>
            {/* 会社員 / 個人事業主 切り替え */}
            <div className="mb-5">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">職業</p>
              <div className="flex gap-2">
                <ToggleBtn active={inp.incomeType === "employee"} onClick={() => set("incomeType", "employee")}>
                  🏢 会社員
                </ToggleBtn>
                <ToggleBtn active={inp.incomeType === "freelance"} onClick={() => set("incomeType", "freelance")}>
                  💼 個人事業主
                </ToggleBtn>
              </div>
            </div>

            {inp.incomeType === "employee" ? (
              <SliderInput
                label="年収"
                value={inp.income}
                min={0} max={3000} step={10} unit="万円"
                onChange={v => set("income", v)}
              />
            ) : (
              <>
                <SliderInput
                  label="年間売上"
                  value={inp.income}
                  min={100} max={5000} step={10} unit="万円"
                  onChange={v => set("income", v)}
                />
                <SliderInput
                  label="年間経費"
                  value={inp.expense}
                  min={0} max={2000} step={10} unit="万円"
                  onChange={v => set("expense", v)}
                />
                <div className="mb-5">
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">青色申告控除</p>
                  <div className="flex gap-2">
                    {([65, 55, 10, 0] as const).map(v => (
                      <ToggleBtn key={v} active={inp.blueReturn === v} onClick={() => set("blueReturn", v)}>
                        {v === 0 ? "白色" : `${v}万`}
                      </ToggleBtn>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* 扶養人数 */}
            <div className="mb-5">
              <label className="text-sm font-medium text-gray-600 dark:text-gray-400 block mb-2">
                扶養家族の人数
              </label>
              <select
                value={inp.dependents}
                onChange={e => set("dependents", Number(e.target.value))}
                className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {[0,1,2,3,4,5].map(n => (
                  <option key={n} value={n}>{n}人{n === 0 ? "（扶養なし）" : ""}</option>
                ))}
              </select>
            </div>

            {/* 配偶者控除 */}
            <div className="mb-5">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">配偶者控除</p>
              <div className="flex gap-2">
                <ToggleBtn active={inp.hasSpouse} onClick={() => set("hasSpouse", true)}>あり</ToggleBtn>
                <ToggleBtn active={!inp.hasSpouse} onClick={() => set("hasSpouse", false)}>なし</ToggleBtn>
              </div>
            </div>

            {/* 障害者控除 */}
            <div className="mb-2">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">障害者控除</p>
              <div className="flex gap-2">
                <ToggleBtn active={inp.hasDisability} onClick={() => set("hasDisability", true)}>あり</ToggleBtn>
                <ToggleBtn active={!inp.hasDisability} onClick={() => set("hasDisability", false)}>なし</ToggleBtn>
              </div>
            </div>
          </Card>
        </section>

        {/* 寄付金額 */}
        <section>
          <SectionTitle color="green">🎁 寄付金額</SectionTitle>
          <Card>
            <SliderInput
              label="寄付する金額"
              value={inp.donation}
              min={1} max={100} step={1} unit="万円"
              onChange={v => set("donation", v)}
            />
            {result.isOver && (
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-3 mt-2">
                <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                  ⚠️ 寄付額が上限の目安（{fmtM(result.limit)}）を超えています。控除後の自己負担額をご確認ください。
                </p>
              </div>
            )}
          </Card>
        </section>

        {/* 結果 */}
        <section>
          <SectionTitle color="blue">📊 シミュレーション結果</SectionTitle>

          {/* 上限額ハイライト */}
          <div className="bg-gradient-to-r from-brand-500 to-orange-400 rounded-2xl p-5 mb-4 text-center">
            <p className="text-white/80 text-xs font-medium mb-1">あなたの控除上限額</p>
            <p className="text-white text-4xl font-black mb-1">{fmtM(result.limit)}</p>
            <p className="text-white/70 text-xs">この金額まで実質2,000円で寄付できます</p>
          </div>

          <Card>
            <StatRow label="寄付金額" value={fmtM(inp.donation)} />
            <StatRow label="所得税の軽減目安（確定申告）" value={fmtM(result.incomeTaxRefund)} />
            <StatRow label="住民税基本分（制度上の算式額）" value={fmtM(result.residentBasicFormula)} />
            <StatRow label="住民税特例分（20%上限適用後）" value={fmtM(result.residentSpecialFormula)} />
            <StatRow label="住民税控除の適用見込み（所得割額上限後）" value={fmtM(result.residentTaxRefund)} />
            <StatRow label="実質自己負担額の目安" value={fmtYen(result.deduction)} highlight />
            <StatRow label="税控除の適用見込み合計" value={fmtM(result.benefit)} highlight />
          </Card>

          <p className="text-xs text-gray-400 mt-2 px-1">
            ※住民税の基本分は寄付額から2,000円を引いた額（総所得金額等の30%が対象上限）の10%で計算し、特例分には住民税所得割額の20%上限があります。基本分と特例分を合わせた控除額も所得割額を超えないようにしています。均等割は控除上限に含めません。所得税の軽減額は推計税額を上限にし、調整控除など個別の税額控除は反映していないため、実際の控除額はさらに少なくなる場合があります。ワンストップ特例では所得税の還付ではなく、住民税から控除されます。
          </p>
          {result.residentTaxCreditLimited && (
            <p className="text-xs text-amber-600 dark:text-amber-400 mt-2 px-1">
              住民税の基本分・特例分の算式額合計が、試算した所得割額を超えるため、適用見込み額は所得割額までに制限しています。
            </p>
          )}
        </section>

        {/* おすすめサイト */}
        <section>
          <SectionTitle color="green">🛒 ふるさと納税サイト</SectionTitle>
          <div className="space-y-3">

            {/* ふるさと本舗 */}
            <a href="https://px.a8.net/svt/ejp?a8mat=4B8113+E4G7EA+5IMU+5YRHE"
              target="_blank" rel="nofollow sponsored noopener"
              className="flex items-center gap-4 bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl rounded-2xl border border-white/60 dark:border-gray-700/60 shadow-sm p-4 active:opacity-70 transition-opacity"
            >
              <div className="w-12 h-12 rounded-xl bg-orange-500 flex items-center justify-center text-2xl flex-shrink-0">🏯</div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-orange-500 font-semibold mb-0.5">ふるさと納税 <span className="font-bold">PR</span></p>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">ふるさと本舗</p>
                <p className="text-xs text-gray-400 mt-0.5">全国の美味しい特産品に特化したふるさと納税サイト →</p>
              </div>
              <span className="text-gray-300 dark:text-gray-600 text-lg flex-shrink-0">›</span>
            </a>
            <img width={1} height={1} src="https://www15.a8.net/0.gif?a8mat=4B8113+E4G7EA+5IMU+5YRHE" alt="" className="border-0" />

            {/* au PAY ふるさと納税 */}
            <a href="https://px.a8.net/svt/ejp?a8mat=4B8113+E22GZ6+54OC+5YRHE"
              target="_blank" rel="nofollow sponsored noopener"
              className="flex items-center gap-4 bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl rounded-2xl border border-white/60 dark:border-gray-700/60 shadow-sm p-4 active:opacity-70 transition-opacity"
            >
              <div className="w-12 h-12 rounded-xl bg-brand-500 flex items-center justify-center text-2xl flex-shrink-0">📱</div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-brand-500 font-semibold mb-0.5">ふるさと納税 <span className="font-bold">PR</span></p>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">au PAY ふるさと納税</p>
                <p className="text-xs text-gray-400 mt-0.5">貯まったPontaポイントで寄附できる →</p>
              </div>
              <span className="text-gray-300 dark:text-gray-600 text-lg flex-shrink-0">›</span>
            </a>
            <img width={1} height={1} src="https://www11.a8.net/0.gif?a8mat=4B8113+E22GZ6+54OC+5YRHE" alt="" className="border-0" />

            {/* ウイスキーふるさと納税 */}
            <a href="https://px.a8.net/svt/ejp?a8mat=4B8113+E3URSI+5U6O+BX3J6"
              target="_blank" rel="nofollow sponsored noopener"
              className="flex items-center gap-4 bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl rounded-2xl border border-white/60 dark:border-gray-700/60 shadow-sm p-4 active:opacity-70 transition-opacity"
            >
              <div className="w-12 h-12 rounded-xl bg-amber-700 flex items-center justify-center text-2xl flex-shrink-0">🥃</div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-amber-700 font-semibold mb-0.5">ふるさと納税 <span className="font-bold">PR</span></p>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">ウイスキーふるさと納税</p>
                <p className="text-xs text-gray-400 mt-0.5">投資家・富裕層に人気。希少ウイスキーをふるさと納税で →</p>
              </div>
              <span className="text-gray-300 dark:text-gray-600 text-lg flex-shrink-0">›</span>
            </a>
            <img width={1} height={1} src="https://www10.a8.net/0.gif?a8mat=4B8113+E3URSI+5U6O+BX3J6" alt="" className="border-0" />

          </div>
          <p className="text-xs text-gray-400 mt-2 px-1">※ 広告・PR を含みます</p>
        </section>

        {/* SEO解説 */}
        <section>
          <SectionTitle color="blue">📖 ふるさと納税の基礎知識</SectionTitle>
          <Card>
            <div className="space-y-5 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white mb-2">ふるさと納税とは</h2>
                <p>好きな自治体に寄付をすることで、寄付額から2,000円を引いた金額が所得税の還付と翌年の住民税から控除される制度です。お礼の品（返礼品）がもらえるため、実質的にお得な制度として人気です。</p>
              </div>
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white mb-2">控除の仕組み</h2>
                <p>控除は所得税（確定申告またはワンストップ特例）と住民税の2段階で行われます。住民税の控除は翌年6月以降の住民税から差し引かれます。</p>
              </div>
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white mb-2">上限額の計算方法</h2>
                <p>寄付額から2,000円を引いた額を基礎に、所得税の寄附金控除、住民税の基本控除、住民税の特例控除を計算します。基本分の対象寄付額は総所得金額等の30%が上限、特例分は住民税所得割額の20%が上限です。基本分と特例分を合わせた住民税控除額は所得割額を超えない範囲で試算し、均等割は含めません。入力条件から自己負担が原則2,000円となる寄付額を逆算します。</p>
              </div>
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white mb-2">注意点</h2>
                <p>寄付年を選択せず、令和8年分（2026年分）の所得税の基礎控除・給与所得控除を使用しています。住民税の基礎控除、配偶者・扶養・障害者控除、社会保険料は簡略化して計算し、個人事業主の社会保険料も概算です。扶養親族の年齢・所得、配偶者の所得、特定親族特別控除、医療費控除、住宅ローン控除、生命保険料控除、株式等の所得、住民税の自治体差は反映しません。実際の上限額は税額通知や自治体の試算で確認してください。</p>
              </div>
            </div>
          </Card>
        </section>

        {/* 広告 */}
        <AdSlot slot="result" context="furusato" />

        {/* FAQ */}
        <section>
          <SectionTitle color="purple">❓ よくある質問</SectionTitle>
          <Card>
            {FAQ_LIST.map((f, i) => <FaqItem key={i} q={f.q} a={f.a} />)}
          </Card>
        </section>

        {/* 他のシミュレーター */}
        <SimulatorGrid excludeId="furusato" />

        <p className="text-center text-xs text-gray-400 dark:text-gray-600 pb-4">
          本シミュレーションは令和8年分の所得税制度を基準にした概算です。申告状況、他の控除などで実際の額と異なります。制度の詳細は
          <a className="underline" href="https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1155.htm" target="_blank" rel="noreferrer">国税庁「ふるさと納税」</a>
          、
          <a className="underline" href="https://www.soumu.go.jp/main_sosiki/jichi_zeisei/czaisei/czaisei_seido/furusato/mechanism/deduction.html" target="_blank" rel="noreferrer">総務省「税金の控除について」</a>
          、
          <a className="underline" href="https://www.tax.metro.tokyo.lg.jp/kazei/life/kojin_ju" target="_blank" rel="noreferrer">東京都主税局「個人住民税」</a>
          、
          <a className="underline" href="https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1199.htm" target="_blank" rel="noreferrer">「基礎控除」</a>
          、
          <a className="underline" href="https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1410.htm" target="_blank" rel="noreferrer">「給与所得控除」</a>
          をご確認ください。
        </p>
      </div>
    </Layout>
  );
}
