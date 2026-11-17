import { Link } from "react-router-dom";
import { track } from "@/features/freelance/lib/track";

const DESTINATION = "/freelance/agents/";

type CrossLinkSource = "income" | "micro-corp" | "kokuho" | "tokyo-kokuho";

export default function FreelanceCrossLink({ from }: { from: CrossLinkSource }) {
  return (
    <aside className="rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-slate-900 p-5 space-y-2">
      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
        ITフリーランスの方へ
      </h2>
      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        使用言語や働き方などの条件で、エージェント5社を比較できます。
      </p>
      <Link
        to={DESTINATION}
        onClick={() => track("cross_link_click", { from, to: "freelance_agents" })}
        className="inline-flex items-center rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-3 transition-colors"
      >
        エージェントを比較する
      </Link>
    </aside>
  );
}
