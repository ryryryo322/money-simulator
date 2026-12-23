// ガイド記事の共通パーツ（段落・箇条書き・FAQ）
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function P({ children }: { children: ReactNode }) {
  return <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">{children}</p>;
}

export function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export function A({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="text-blue-700 dark:text-blue-300 underline underline-offset-2">
      {children}
    </Link>
  );
}

export function Faq({ items }: { items: { q: string; a: ReactNode }[] }) {
  return (
    <div className="space-y-4">
      {items.map((item) => (
        <div key={item.q} className="space-y-1">
          <h3 className="text-base font-bold">{item.q}</h3>
          <P>{item.a}</P>
        </div>
      ))}
    </div>
  );
}
