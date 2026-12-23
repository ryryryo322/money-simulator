// ============================================
// ガイド記事のメタ情報（トップページ・ガイド一覧などで使用）
//
// 【URLの構造】
//   /freelance/guide/          ガイド一覧（技術別・テーマ別の記事の入口）
//   /freelance/guide/selection/   エージェントの選び方
//   /freelance/guide/trust/       信頼できるエージェントの見分け方
//   /freelance/guide/java/        Javaエンジニア向けの記事
//   /freelance/guide/remote/      リモート条件の違い
//   /freelance/guide/regional/    地方在住者向けの比較
//   /freelance/guide/experience/  実務経験と応募条件
//
// 記事を増やすときは、ここに追記して、pages/ に記事ページを作り、FreelanceApp.tsx の
// "guide" 配下にルートを足します。
// ============================================

export const GUIDE_PATH = "/freelance/guide/";

export interface ArticleMeta {
  path: string;
  /** 何についての記事か（一覧のラベル用） */
  topic: string;
  title: string;
  summary: string;
  publishedAt: string;
  updatedAt: string;
}

export const JAVA_ARTICLE: ArticleMeta = {
  path: "/freelance/guide/java/",
  topic: "Java",
  title: "Javaフリーランスエージェントの選び方｜案件・リモート・実務経験で比較",
  summary:
    "Javaエンジニアがフリーランスエージェントを選ぶときの見方を解説。案件の仕事内容、実務経験と応募条件、フルリモートとリモート相談可の違い、登録前の確認事項をまとめました。",
  publishedAt: "2026-11-01",
  updatedAt: "2026-12-23",
};

export const REMOTE_ARTICLE: ArticleMeta = {
  path: "/freelance/guide/remote/",
  topic: "リモート",
  title: "フルリモートとリモート相談可の違い｜案件条件の確認ポイント",
  summary:
    "フリーランス案件のフルリモートとリモート相談可の違いを解説。エージェントごとの公開情報を比較し、応募前に確認したい出社条件をまとめました。",
  publishedAt: "2026-11-17",
  updatedAt: "2026-12-23",
};

export const REGIONAL_ARTICLE: ArticleMeta = {
  path: "/freelance/guide/regional/",
  topic: "地方在住",
  title: "地方在住者向けフリーランスエージェントの見方｜勤務地とリモート条件",
  summary:
    "地方在住でフリーランス案件を探すときに確認したい勤務地、出社条件、対応地域の見方を、エージェントの公開情報から解説します。",
  publishedAt: "2026-11-17",
  updatedAt: "2026-12-23",
};

export const EXPERIENCE_ARTICLE: ArticleMeta = {
  path: "/freelance/guide/experience/",
  topic: "実務経験",
  title: "実務経験とフリーランス案件の応募条件｜確認できる情報から解説",
  summary:
    "エージェント共通の登録条件と個別案件の応募条件を区別し、実務経験の伝え方や、応募前に確認したい点を比較データとともに解説します。",
  publishedAt: "2026-11-17",
  updatedAt: "2026-12-23",
};

export const SELECTION_ARTICLE: ArticleMeta = {
  path: "/freelance/guide/selection/",
  topic: "選び方",
  title: "フリーランスエージェントの選び方｜比較する7つのポイントと失敗しない確認事項",
  summary:
    "案件、マージン、リモート条件、支払いサイト、保障、担当者の対応、契約条件の7点から、フリーランスエージェントの比べ方と登録前の確認事項を解説します。",
  publishedAt: "2026-12-23",
  updatedAt: "2026-12-23",
};

export const TRUST_ARTICLE: ArticleMeta = {
  path: "/freelance/guide/trust/",
  topic: "信頼性",
  title: "信頼できるフリーランスエージェントの見分け方｜契約・報酬・担当者の確認ポイント",
  summary:
    "契約と報酬の透明性、担当者の対応、更新・終了の条件など、信頼できるエージェントかを客観的に判断するための確認ポイントをまとめました。",
  publishedAt: "2026-12-23",
  updatedAt: "2026-12-23",
};

export const ARTICLES: ArticleMeta[] = [
  SELECTION_ARTICLE,
  TRUST_ARTICLE,
  JAVA_ARTICLE,
  REMOTE_ARTICLE,
  REGIONAL_ARTICLE,
  EXPERIENCE_ARTICLE,
];
