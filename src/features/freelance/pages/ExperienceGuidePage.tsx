import { Link } from "react-router-dom";
import GuideAgentTable from "../components/GuideAgentTable";
import GuideArticleLayout, { GuideSection } from "../components/GuideArticleLayout";
import { EXPERIENCE_ARTICLE } from "../data/articles";
import seoMetadata from "../seoMetadata.json";

const toc = [
  { id: "registration", label: "登録条件と案件の応募条件を分ける" },
  { id: "examples", label: "個別案件の条件例を確認する" },
  { id: "prepare", label: "経験を伝えるために整理すること" },
  { id: "apply", label: "応募前に条件を確かめる" },
];

export default function ExperienceGuidePage() {
  return (
    <GuideArticleLayout article={EXPERIENCE_ARTICLE} seo={seoMetadata.experienceGuide} toc={toc}>
      <GuideSection id="registration" title="登録条件と案件の応募条件を分ける">
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          フリーランスエージェントへの登録と、個別案件への応募では、確認される条件が異なる場合があります。案件ごとに必要な技術や経験が示されることもあるため、応募先ごとの要件を確認しましょう。
        </p>
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          比較データでは、各社共通の登録条件として公式に確認できた実務経験年数は記録されていません。一方、募集案件には個別の経験条件が記載されることがあります。年数だけで登録や応募の可否を決めつけないようにしましょう。
        </p>
      </GuideSection>

      <GuideSection id="examples" title="個別案件の条件例を確認する">
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          次の表は比較ページと共通のデータに記録された個別案件の条件例から生成しています。案件ごとの例であり、エージェント全体の登録条件や、ほかの案件にも共通する基準ではありません。
        </p>
        <GuideAgentTable variant="experience" />
      </GuideSection>

      <GuideSection id="prepare" title="経験を伝えるために整理すること">
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          <li>担当した工程と、自分が担った役割</li>
          <li>業務で使った言語、フレームワーク、開発環境</li>
          <li>チームでの進め方や、課題に対して工夫したこと</li>
          <li>希望する業務や働き方と、対応できる条件</li>
        </ul>
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          経験年数だけでなく、どのような業務をどのように進めたかを説明できるように整理すると、案件との適合を相談しやすくなります。
        </p>
      </GuideSection>

      <GuideSection id="apply" title="応募前に条件を確かめる">
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
          気になる案件があれば、必須条件と歓迎条件の区別、経験の確認方法、応募時に用意する情報を担当者に確認しましょう。公開情報は更新されることがあるため、応募前には公式の案件ページや担当者から最新の条件を確認してください。
        </p>
        <Link to="/freelance/agents/" className="inline-flex items-center rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-3 transition-colors">
          エージェント比較表を見る
        </Link>
      </GuideSection>
    </GuideArticleLayout>
  );
}
