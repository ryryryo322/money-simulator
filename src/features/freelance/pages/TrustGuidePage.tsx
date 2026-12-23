// /freelance/guide/trust/ 信頼できるエージェントの見分け方
import GuideArticleLayout, { GuideSection } from "../components/GuideArticleLayout";
import { A, Faq, List, P } from "../components/GuideText";
import { TRUST_ARTICLE } from "../data/articles";
import seoMetadata from "../seoMetadata.json";

/** フリーランス・事業者間取引適正化等法の内容を確認した日 */
const LAW_CHECKED_AT = "2026-12-23";

const toc = [
  { id: "law", label: "法律で定められているルール" },
  { id: "terms", label: "契約内容と報酬条件の透明性" },
  { id: "staff", label: "担当者の対応と案件紹介" },
  { id: "renewal", label: "契約の更新と終了" },
  { id: "checklist", label: "登録前の確認項目" },
  { id: "faq", label: "よくある質問" },
];

function Official({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-blue-700 dark:text-blue-300 underline underline-offset-2">
      {children} ↗
    </a>
  );
}

export default function TrustGuidePage() {
  return (
    <GuideArticleLayout article={TRUST_ARTICLE} seo={seoMetadata.trustGuide} toc={toc}>
      <GuideSection id="law" title="法律で定められているルール">
        <P>
          2024年11月に「フリーランス・事業者間取引適正化等法」が施行されました。従業員を使わない個人などに業務を委託する事業者が対象です。エージェントがあなたに業務を再委託する場合は対象になりえますが、単なる仲介の場合は該当しません。まず、自分の契約相手が誰かを確認してください。また、発注事業者の条件（従業員の有無など）と委託期間によって、適用される義務は異なります。
        </P>
        <P>
          主な内容は次のとおりです。下の「特定の発注事業者」とは、従業員を使う個人、または役員が2人以上いるか従業員を使う法人を指します（法律上は「特定業務委託事業者」）。
        </P>
        <List
          items={[
            "取引条件の明示（業務を委託するすべての事業者。期間を問わない）：業務内容、報酬額、支払期日などを、書面やメールなどですぐに明示する（口頭だけは不可）",
            "報酬の支払期日（特定の発注事業者。期間を問わない）：役務の提供を受けた日から60日以内のできる限り短い期間で定める。条件を明示した再委託では、元の委託者の支払期日から30日以内とする例外がある",
            "禁止行為（特定の発注事業者が、1か月以上の委託をする場合。更新で1か月以上になる場合を含む）：本人に責任のない受領拒否や報酬の減額などが禁止される",
            "解除・不更新の予告（特定の発注事業者が、6か月以上の委託をする場合。更新で6か月以上になる場合を含む）：途中解除や不更新をするときは、原則として30日前までに予告する。予告から満了までの間に求められれば、理由も開示する（いずれも例外あり）",
          ]}
        />
        <P>
          1か月未満の委託には上記の禁止行為の規定が、6か月未満の委託には予告の規定が適用されません。ただし、契約の内容や他の法律による保護がなくなるという意味ではありません。
        </P>
        <P>
          確認日：{LAW_CHECKED_AT}。出典：
          <Official href="https://jsite.mhlw.go.jp/fukushima-roudoukyoku/content/contents/002843717.pdf">
            厚生労働省福島労働局掲載の法律パンフレット（令和8年9月改訂）
          </Official>
          、
          <Official href="https://www.jftc.go.jp/freelancelaw_2026/">公正取引委員会の特設サイト</Official>
          。この記事は一般的な解説で、個別の契約の適法性を判断するものではありません。トラブルがある場合は、弁護士に無料で相談できる「フリーランス・トラブル110番」（0120-532-110、平日9:30〜16:30）があります。
        </P>
      </GuideSection>

      <GuideSection id="terms" title="契約内容と報酬条件の透明性">
        <P>次の項目を、質問すれば文面で答えてもらえるかを見ます。</P>
        <List
          items={[
            "契約の相手（会社名）と契約の形（準委任・請負など）",
            "報酬額、精算幅、超過・控除の計算方法",
            "支払期日と振込手数料の負担",
            "マージンを開示するか。非開示なら、手取り額の根拠を説明できるか",
            "競業避止や直接取引の制限など、契約終了後も続く条項",
          ]}
        />
      </GuideSection>

      <GuideSection id="staff" title="担当者の対応と案件紹介">
        <P>対応の良し悪しは、次のような行動で判断できます。1回の印象ではなく、複数回のやり取りで見ましょう。</P>
        <List
          items={[
            "希望条件と違う案件を紹介するとき、違う点と理由を説明する",
            "分からないことを確認してから回答し、回答の時期を伝える",
            "辞退した場合にも理由を聞き、次の提案に反映する",
            "即日の決断を繰り返し求める、質問への答えを避ける、といったことが続く場合は、条件を文面で確認し、他社と比較する",
          ]}
        />
      </GuideSection>

      <GuideSection id="renewal" title="契約の更新と終了">
        <List
          items={[
            "契約期間の単位（1か月・3か月など）と、更新の意思を確認する時期",
            "自分から終了する場合の申し出の期限と方法",
            "発注側の都合で終了する場合の予告期間と、作業済み分の支払い",
            "次の案件の紹介をいつから始められるか",
          ]}
        />
      </GuideSection>

      <GuideSection id="checklist" title="登録前の確認項目">
        <List
          items={[
            "運営会社の名称、所在地、連絡先が公式サイトに書かれている",
            "個人情報の利用目的と、経歴情報を企業へ提供する前の同意の扱い",
            "登録や利用に費用がかかるか。有料の保障プランがあるか",
            "退会や登録情報の削除の方法",
          ]}
        />
        <P>
          比較の進め方は<A to="/freelance/guide/selection/">エージェントの選び方</A>、各社の公開情報は<A to="/freelance/agents/">5社比較</A>で確認できます。
        </P>
      </GuideSection>

      <GuideSection id="faq" title="よくある質問">
        <Faq
          items={[
            { q: "マージンを公開していない会社は避けるべきですか？", a: "非公開であることだけでは判断できません。手取り額、精算条件、支払期日を明確に説明できるかを確認してください。" },
            { q: "契約書がないまま稼働を始めてもよいですか？", a: "開始前に、取引条件を書面やメールなど記録が残る形で受け取って確認しましょう。" },
            { q: "条件が求人の表示と違っていたら？", a: "違う点を文面で確認し、納得できなければ契約前に辞退を検討してください。募集情報の表示にも法律上のルールがある場合があります。" },
          ]}
        />
      </GuideSection>
    </GuideArticleLayout>
  );
}
