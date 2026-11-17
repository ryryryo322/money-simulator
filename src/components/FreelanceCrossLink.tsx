import { Link, useLocation } from "react-router-dom";
import { trackCrossLinkClick } from "@/lib/analytics";

const DESTINATION = "/freelance/agents/";

export default function FreelanceCrossLink() {
  const { pathname } = useLocation();

  return (
    <aside className="rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-slate-900 p-5 space-y-2">
      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
        フリーランスの案件探しもサポート
      </h2>
      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        エージェントの対応条件や案件情報を確認したい方は、フリーランスナビの比較表をご覧ください。
      </p>
      <Link
        to={DESTINATION}
        onClick={() => trackCrossLinkClick(pathname, DESTINATION)}
        className="inline-flex items-center rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-3 transition-colors"
      >
        フリーランスエージェントを比較する
      </Link>
    </aside>
  );
}
