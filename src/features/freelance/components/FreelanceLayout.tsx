// ============================================
// フリーランスナビ専用レイアウト（専用ヘッダー・ナビ・フッター）
// お金シミュレーター側のLayoutとは独立しています。
// ============================================

import { Link, NavLink } from "react-router-dom";
import type { MouseEvent, ReactNode } from "react";
import { track } from "../lib/track";
import { useScrollTop } from "@/hooks/useScrollTop";
import { SERVICE_NAME } from "../config";

const navClass = ({ isActive }: { isActive: boolean }) =>
  `px-1.5 sm:px-3 py-2 rounded-lg text-[13px] sm:text-sm font-medium whitespace-nowrap transition-colors ${
    isActive
      ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
      : "text-slate-600 hover:text-blue-700 dark:text-slate-300 dark:hover:text-blue-300"
  }`;

// ナビ内リンクの計測はここ1か所だけで行う（各リンクに追加すると二重計測になる）
function trackInternalLink(event: MouseEvent<HTMLDivElement>) {
  const link = (event.target as Element).closest("a");
  const to = link?.getAttribute("href");
  if (!link || !to?.startsWith("/freelance/")) return;
  const placement = link.closest('nav[aria-label="パンくず"]')
    ? "breadcrumb"
    : link.closest("header.sticky")
      ? "header"
      : link.closest("footer")
        ? "footer"
        : "body";
  track("internal_link_click", { from_path: window.location.pathname, to_path: to, placement });
}

export default function FreelanceLayout({ children }: { children: ReactNode }) {
  useScrollTop();

  return (
    <div onClickCapture={trackInternalLink} className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans antialiased">
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-2 sm:gap-3">
          <Link to="/freelance/" className="flex items-baseline gap-2 min-w-0">
            <span className="text-base sm:text-lg font-black tracking-tight text-blue-700 dark:text-blue-400 whitespace-nowrap">
              {SERVICE_NAME}
            </span>
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
              ITフリーランスのエージェント比較
            </span>
          </Link>
          <nav className="flex items-center gap-1" aria-label="フリーランスナビ メニュー">
            <NavLink to="/freelance/agents/" className={navClass}>
              エージェント比較
            </NavLink>
            <NavLink to="/freelance/diagnosis/" className={navClass}>
              条件別診断
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-8">{children}</main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-5xl mx-auto px-4 py-6 space-y-3 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <Link to="/freelance/" className="hover:text-blue-700 dark:hover:text-blue-300">
              トップ
            </Link>
            <Link to="/freelance/agents/" className="hover:text-blue-700 dark:hover:text-blue-300">
              エージェント比較
            </Link>
            <Link to="/freelance/diagnosis/" className="hover:text-blue-700 dark:hover:text-blue-300">
              条件別診断
            </Link>
            <Link to="/freelance/guide/" className="hover:text-blue-700 dark:hover:text-blue-300">
              ガイド
            </Link>
          </div>
          <p>掲載情報は変更されている場合があります。最新の情報は、各社の公式サイトでご確認ください。</p>
          <p>
            個人事業主の手取り・国保などの計算は、姉妹ツールの{" "}
            <Link to="/" className="underline hover:text-blue-700 dark:hover:text-blue-300">
              お金シミュレーター（R Tool Lab）
            </Link>{" "}
            をご利用ください。
          </p>
        </div>
      </footer>
    </div>
  );
}
