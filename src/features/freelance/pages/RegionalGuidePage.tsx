import { Link } from "react-router-dom";
import GuideAgentTable from "../components/GuideAgentTable";
import GuideArticleLayout, { GuideSection } from "../components/GuideArticleLayout";
import { REGIONAL_ARTICLE } from "../data/articles";
import seoMetadata from "../seoMetadata.json";

const toc = [
  { id: "conditions", label: "地方在住者が確認したい条件" },
  { id: "regions", label: "エージェントの対応地域を比較する" },
  { id: "remote", label: "リモート案件でも確認が必要なこと" },
  { id: "questions", label: "相談時に伝えておきたい内容" },
];

export default function RegionalGuidePage() {
  return (
    <GuideArticleLayout article={REGIONAL_ARTICLE} seo={seoMetadata.regionalGuide} toc={toc}>
      <GuideSection id="conditions" title="地方在住者が確認したい条件">
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          エージェントの対応地域に自分の地域が書かれていても、希望する勤務地の案件や、居住地から継続して働ける案件があるとは限りません。拠点の所在地、案件の勤務地、登録や面談の対象地域は、それぞれ分けて確認しましょう。
        </p>
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          公開されている地域情報は、確認できた案件の例を示す場合があります。記載がない地域を一律に対象外と判断せず、希望する働き方と合わせて相談することが大切です。
        </p>
      </GuideSection>

      <GuideSection id="regions" title="エージェントの対応地域を比較する">
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          表は比較ページと共通のデータから地域情報を自動生成しています。確認できた地域の例であり、対応範囲の網羅や、現在募集中の案件を保証するものではありません。
        </p>
        <GuideAgentTable variant="regional" />
      </GuideSection>

      <GuideSection id="remote" title="リモート案件でも確認が必要なこと">
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          <li>案件に記載された勤務地と、居住地の制限</li>
          <li>参画時や業務上必要な場合の出社条件</li>
          <li>出社が必要になった場合の移動先や、費用の扱い</li>
          <li>リモートの可否が案件単位か、エージェント全体の案内か</li>
        </ul>
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          フルリモートとリモート相談可は別の条件です。
          <Link to="/freelance/guide/remote/" className="ml-1 text-blue-700 dark:text-blue-300 underline underline-offset-2">
            リモート条件の違い
          </Link>
          も確認しておきましょう。
        </p>
      </GuideSection>

      <GuideSection id="questions" title="相談時に伝えておきたい内容">
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          居住地域、出社できる範囲、希望する勤務形態、経験した業務を具体的に伝えると、紹介可能な案件を確認しやすくなります。条件に合う案件が見つからない場合に、優先したい条件と調整できる条件を分けて伝える方法もあります。
        </p>
        <Link to="/freelance/agents/" className="inline-flex items-center rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-3 transition-colors">
          エージェント比較表を見る
        </Link>
      </GuideSection>
    </GuideArticleLayout>
  );
}
