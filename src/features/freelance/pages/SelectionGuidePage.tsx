// /freelance/guide/selection/ エージェントの選び方（言語を限定しない総合ガイド）
import GuideArticleLayout, { GuideSection } from "../components/GuideArticleLayout";
import { A, Faq, List, P } from "../components/GuideText";
import { SELECTION_ARTICLE } from "../data/articles";
import seoMetadata from "../seoMetadata.json";

const toc = [
  { id: "why", label: "複数社を比較する理由" },
  { id: "points", label: "比較する7つのポイント" },
  { id: "profile", label: "経験や働き方ごとに重視する点" },
  { id: "multiple", label: "複数登録のメリットと注意点" },
  { id: "check", label: "登録前と面談で確認すること" },
  { id: "mistakes", label: "失敗しやすいパターン" },
  { id: "faq", label: "よくある質問" },
];

export default function SelectionGuidePage() {
  return (
    <GuideArticleLayout article={SELECTION_ARTICLE} seo={seoMetadata.selectionGuide} toc={toc}>
      <GuideSection id="why" title="複数社を比較する理由">
        <P>
          エージェントごとに、扱う案件、支払いの条件、保障や福利厚生は異なります。1社の提案だけでは、単価や勤務条件が自分の経験に対して妥当かを判断しにくくなります。2〜3社の提案を同じ項目で並べると、違いが見えます。
        </P>
      </GuideSection>

      <GuideSection id="points" title="比較する7つのポイント">
        <h3 className="text-base font-bold">1. 案件数・対応言語・経験年数</h3>
        <P>
          総案件数より、自分の言語と工程に合う案件があるかを確認します。件数は会社ごとに集計方法が違うため、そのまま比べられません。経験年数の条件は案件ごとに異なります（
          <A to="/freelance/guide/experience/">実務経験と応募条件</A>）。
        </P>
        <h3 className="text-base font-bold">2. 希望単価とマージン</h3>
        <P>
          マージン（手数料）は公開していない会社もあります。非公開の場合は、手取りになる月額、精算幅（月の稼働時間の下限と上限）、超過・控除の計算方法を確認して、同じ条件で比べます。単価が高くても、精算幅が広ければ時間あたりの報酬は下がることがあります。
        </P>
        <h3 className="text-base font-bold">3. フルリモートかリモート相談可か</h3>
        <P>
          「リモート可」には一部出社の案件も含まれます。参画初期の出社、月や週の出社回数、貸与PCの受け取りまで確認します（
          <A to="/freelance/guide/remote/">2つの違い</A>）。
        </P>
        <h3 className="text-base font-bold">4. 支払いサイト</h3>
        <P>
          「月末締め翌月15日払い」と「翌月末払い」では、入金が約半月ずれます。独立直後は最初の入金まで1〜2か月以上かかることがあるため、生活費の準備とあわせて確認します。
        </P>
        <h3 className="text-base font-bold">5. 福利厚生・保障制度</h3>
        <P>
          制度の名前ではなく、利用できる人の条件、月額費用、審査の有無、参画していない期間も使えるかを確認します。
        </P>
        <h3 className="text-base font-bold">6. 担当者の対応と案件紹介の質</h3>
        <P>
          希望条件を聞いたうえで、合わない点も含めて説明してくれるかを見ます（<A to="/freelance/guide/trust/">信頼できるエージェントの見分け方</A>）。
        </P>
        <h3 className="text-base font-bold">7. 商流と契約条件</h3>
        <P>
          エンド企業との間に何社入るか、契約の形（準委任か請負か）、契約期間と更新の単位、途中終了の条件を確認します。
        </P>
      </GuideSection>

      <GuideSection id="profile" title="経験や働き方ごとに重視する点">
        <h3 className="text-base font-bold">Java・C#の業務システム開発で実務3〜7年の場合</h3>
        <P>
          言語名だけでなく、担当できる工程（基本設計・詳細設計・実装・テスト・運用保守）と、使ったフレームワーク、データベースを伝えて、紹介される案件の幅を比べます。実装中心で年数を重ねるのか、設計まで広げたいのかを先に決めると、提案を選びやすくなります。Javaについては
          <A to="/freelance/guide/java/">Java向けガイド</A>も参考にしてください。
        </P>
        <h3 className="text-base font-bold">リモートを希望する場合</h3>
        <P>
          業務システムの案件では、顧客環境の都合で出社が必要になることがあります。フルリモート必須なのか、月数回の出社なら可能なのかを先に伝えます。
        </P>
        <h3 className="text-base font-bold">地方に住んでいる場合</h3>
        <P>
          フルリモートでも居住地の条件があったり、出社時の交通費が自己負担だったりします。緊急時の出社を含めて確認します（
          <A to="/freelance/guide/regional/">地方在住者向けガイド</A>）。
        </P>
      </GuideSection>

      <GuideSection id="multiple" title="複数登録のメリットと注意点">
        <P>提案の幅が広がり、単価や条件の相場を比べられます。一方で、次の点には注意が必要です。</P>
        <List
          items={[
            "同じ案件に別々の会社から応募しない。応募先と経由した会社を一覧で管理する",
            "面談や選考が並行する場合は、返答の期限を早めに伝える",
            "登録を増やしすぎると連絡の対応が負担になる。まず2〜3社で比べる",
          ]}
        />
      </GuideSection>

      <GuideSection id="check" title="登録前と面談で確認すること">
        <List
          items={[
            "希望に合う言語・工程の案件が、実際に紹介できるか",
            "提示する単価の精算幅と、超過・控除の条件",
            "支払期日と、振込手数料の負担",
            "出社の頻度と勤務地、稼働開始の時期",
            "契約期間、更新の確認時期、途中終了の予告期間",
            "契約終了後の直接取引を制限する条項があるか",
          ]}
        />
      </GuideSection>

      <GuideSection id="mistakes" title="失敗しやすいパターン">
        <List
          items={[
            "単価だけで選び、精算幅や支払期日を確認していない",
            "「リモート可」をフルリモートと思い込む",
            "総案件数の多さで選び、自分の言語や地域の案件を確認していない",
            "稼働中の案件の更新時期を把握せず、次の案件探しが遅れる",
            "口頭の説明だけで進め、条件を文面で残していない",
          ]}
        />
      </GuideSection>

      <GuideSection id="faq" title="よくある質問">
        <Faq
          items={[
            { q: "何社に登録すればよいですか？", a: "決まった正解はありません。条件を比べられる2〜3社から始めると、管理の負担を抑えられます。" },
            { q: "実務3年未満でも登録できますか？", a: "会社や案件によって異なります。個別案件に経験年数の条件がある場合もあるため、経歴を伝えて確認してください。" },
            { q: "会社員のうちに登録してもよいですか？", a: "情報収集はできますが、稼働開始時期を正直に伝えましょう。勤務先の就業規則や副業の扱いも確認してください。" },
            { q: "マージンは必ず教えてもらえますか？", a: "公開や開示の方針は会社ごとに違います。開示されない場合は、手取りの月額と精算条件で比べます。" },
          ]}
        />
        <P>
          各社の違いは<A to="/freelance/agents/">5社比較</A>、自分の条件との一致は<A to="/freelance/diagnosis/">条件別診断</A>で確認できます。
        </P>
      </GuideSection>
    </GuideArticleLayout>
  );
}
