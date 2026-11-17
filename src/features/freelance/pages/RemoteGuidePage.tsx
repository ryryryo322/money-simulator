import { Link } from "react-router-dom";
import GuideAgentTable from "../components/GuideAgentTable";
import GuideArticleLayout, { GuideSection } from "../components/GuideArticleLayout";
import { REMOTE_ARTICLE } from "../data/articles";
import seoMetadata from "../seoMetadata.json";

const toc = [
  { id: "difference", label: "フルリモートとリモート相談可の違い" },
  { id: "comparison", label: "エージェントの公開情報を比較する" },
  { id: "check", label: "応募前に確認したい勤務条件" },
  { id: "choose", label: "希望条件に合う案件を探す" },
];

export default function RemoteGuidePage() {
  return (
    <GuideArticleLayout article={REMOTE_ARTICLE} seo={seoMetadata.remoteGuide} toc={toc}>
      <GuideSection id="difference" title="フルリモートとリモート相談可の違い">
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          「フルリモート」は、案件の条件として原則出社を求めない働き方を指します。一方、「リモート相談可」は、出社を含む働き方や、出社頻度を相談できる案件も含む表現です。求人に「リモート」と書かれていても、両者が同じ条件とは限りません。
        </p>
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          フルリモートの案件でも、参画時の手続きや業務内容に応じて出社を求められることがあります。案件ごとの条件を確認し、エージェント全体の特徴と個別案件の募集条件を分けて考えましょう。
        </p>
      </GuideSection>

      <GuideSection id="comparison" title="エージェントの公開情報を比較する">
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          次の表は、比較ページと共通のデータから、フルリモート案件とリモート相談可の掲載状況を生成しています。「掲載を確認」は公開情報で該当する記載を確認できたという意味で、案件数や割合を示すものではありません。「未確認」は掲載がないという意味ではありません。
        </p>
        <GuideAgentTable variant="remote" />
      </GuideSection>

      <GuideSection id="check" title="応募前に確認したい勤務条件">
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          <li>通常時と参画開始時の出社の有無、頻度、場所</li>
          <li>「相談可」の場合に、出社日を誰がどのように決めるか</li>
          <li>業務や契約の状況によって勤務条件が変わる可能性</li>
          <li>自宅以外から作業する場合のセキュリティや設備の条件</li>
        </ul>
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          地方在住の方は、勤務地と出社条件も合わせて確認しましょう。
          <Link to="/freelance/guide/regional/" className="ml-1 text-blue-700 dark:text-blue-300 underline underline-offset-2">
            地方在住者向けのエージェントの見方
          </Link>
          も参考になります。
        </p>
      </GuideSection>

      <GuideSection id="choose" title="希望条件に合う案件を探す">
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          比較表で公開情報の傾向を確認したら、個別の案件ページで自分の希望する働き方を確認してください。出社の可否だけでなく、勤務地や稼働条件などもまとめて相談すると、条件の行き違いを防ぎやすくなります。
        </p>
        <Link to="/freelance/agents/" className="inline-flex items-center rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-3 transition-colors">
          エージェント比較表を見る
        </Link>
      </GuideSection>
    </GuideArticleLayout>
  );
}
