import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ARTICLES, GUIDE_PATH, type ArticleMeta } from "../data/articles";
import { SERVICE_NAME, SITE_ORIGIN } from "../config";
import { breadcrumbJsonLd, useDocumentHead } from "../lib/useDocumentHead";

interface Props {
  article: ArticleMeta;
  seo: { title: string; description: string };
  toc: { id: string; label: string }[];
  children: ReactNode;
}

export function GuideSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 space-y-4">
      <h2 className="text-xl font-black tracking-tight border-l-4 border-blue-600 pl-3">{title}</h2>
      {children}
    </section>
  );
}

export default function GuideArticleLayout({ article, seo, toc, children }: Props) {
  const articleUrl = `${SITE_ORIGIN}${article.path}`;

  useDocumentHead({
    ...seo,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Article",
          headline: article.title,
          description: article.summary,
          inLanguage: "ja",
          datePublished: article.publishedAt,
          dateModified: article.updatedAt,
          mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
          author: { "@type": "Organization", name: SERVICE_NAME },
          publisher: { "@type": "Organization", name: "R Tool Lab", url: SITE_ORIGIN },
        },
        breadcrumbJsonLd([
          { name: SERVICE_NAME, url: `${SITE_ORIGIN}/freelance/` },
          { name: "ガイド", url: `${SITE_ORIGIN}${GUIDE_PATH}` },
          { name: article.title, url: articleUrl },
        ]),
      ],
    },
  });

  return (
    <article className="max-w-3xl mx-auto space-y-10">
      <nav className="text-xs text-slate-500 dark:text-slate-400" aria-label="パンくず">
        <Link to="/freelance/" className="hover:underline">
          {SERVICE_NAME}
        </Link>{" "}
        ＞{" "}
        <Link to={GUIDE_PATH} className="hover:underline">
          ガイド
        </Link>{" "}
        ＞ {article.title}
      </nav>

      <header className="space-y-4">
        <h1 className="text-2xl sm:text-3xl font-black leading-tight tracking-tight">{article.title}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          公開日：{article.publishedAt}　最終更新：{article.updatedAt}
        </p>
        <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">{article.summary}</p>
        <nav className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4" aria-label="目次">
          <p className="text-sm font-bold mb-2">目次</p>
          <ol className="list-decimal pl-5 space-y-1 text-sm">
            {toc.map((item) => (
              <li key={item.id}>
                <a href={`#${item.id}`} className="text-blue-700 dark:text-blue-300 hover:underline">
                  {item.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      {children}

      <section className="space-y-3">
        <h2 className="text-lg font-bold">あわせて読みたい</h2>
        <ul className="list-disc pl-5 space-y-2 text-sm">
          {ARTICLES.filter((item) => item.path !== article.path).map((item) => (
            <li key={item.path}>
              <Link to={item.path} className="text-blue-700 dark:text-blue-300 underline underline-offset-2">
                {item.title}
              </Link>
            </li>
          ))}
          <li>
            <Link to="/freelance/diagnosis/" className="text-blue-700 dark:text-blue-300 underline underline-offset-2">
              条件別診断を試す
            </Link>
          </li>
          <li>
            <Link to="/freelance/agents/" className="text-blue-700 dark:text-blue-300 underline underline-offset-2">
              エージェント比較表を見る
            </Link>
          </li>
        </ul>
      </section>
    </article>
  );
}
