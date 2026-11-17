import type { ReactNode } from "react";
import { AGENTS } from "../data/agents";

type TableVariant = "remote" | "regional" | "experience";

const unavailableCaseUrls = new Set(["https://pe-bank.jp/project/java/27700-42/"]);

function SourceLink({ url, label }: { url: string; label: string }) {
  if (unavailableCaseUrls.has(url)) {
    return <span className="text-xs text-slate-500 dark:text-slate-400">出典ページは掲載終了</span>;
  }

  return (
    <a href={url} target="_blank" rel="nofollow noopener noreferrer" className="text-xs text-blue-700 dark:text-blue-300 underline">
      {label} ↗
    </a>
  );
}

function renderTriValue(value: "yes" | "limited" | "no" | "unknown") {
  const labels = {
    yes: "掲載を確認",
    limited: "一部を確認",
    no: "掲載を確認できず",
    unknown: "未確認",
  };
  return labels[value];
}

function getTableRows(variant: TableVariant): { name: string; cells: ReactNode[] }[] {
  return AGENTS.map((agent) => {
    if (variant === "remote") {
      const fullRemoteSource = agent.fullRemote.sources.find((source) => source.kind === "official");
      const remoteConsultSource = agent.remoteConsult.sources.find((source) => source.kind === "official");
      return {
        name: agent.name,
        cells: [
          <>
            {renderTriValue(agent.fullRemote.value)}
            {fullRemoteSource && <SourceLink url={fullRemoteSource.url} label="公式情報" />}
          </>,
          <>
            {renderTriValue(agent.remoteConsult.value)}
            {remoteConsultSource && <SourceLink url={remoteConsultSource.url} label="公式情報" />}
          </>,
        ],
      };
    }

    if (variant === "regional") {
      const region = agent.regions.value;
      const source = agent.regions.sources.find((item) => item.kind === "official");
      return {
        name: agent.name,
        cells: [
          <>
            {region?.label ?? "未確認"}
            {source && <SourceLink url={source.url} label="公式情報" />}
          </>,
        ],
      };
    }

    const example = agent.experience.caseExample;
    return {
      name: agent.name,
      cells: [
        <>
          {example?.text ?? "個別案件の条件例は未確認"}
          {example && <SourceLink url={example.source.url} label="出典" />}
        </>,
      ],
    };
  });
}

const headers: Record<TableVariant, string[]> = {
  remote: ["フルリモート案件", "リモート相談可の案件"],
  regional: ["公開情報で確認した地域"],
  experience: ["確認できた個別案件の条件例"],
};

export default function GuideAgentTable({ variant }: { variant: TableVariant }) {
  const rows = getTableRows(variant);

  return (
    <>
      <div className="sm:hidden space-y-3">
        {rows.map((row) => (
          <div
            key={row.name}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2"
          >
            <p className="text-sm font-bold">{row.name}</p>
            {row.cells.map((cell, index) => (
              <div key={headers[variant][index]}>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {headers[variant][index]}
                </p>
                <div className="text-sm leading-relaxed break-words">{cell}</div>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="hidden sm:block">
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full min-w-[36rem] text-sm border-collapse">
            <caption className="sr-only">フリーランスエージェントの比較</caption>
            <thead>
              <tr>
                <th scope="col" className="text-left p-3 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800">
                  エージェント
                </th>
                {headers[variant].map((header) => (
                  <th key={header} scope="col" className="text-left p-3 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.name}>
                  <th scope="row" className="p-3 text-left align-top font-semibold border-t border-slate-200 dark:border-slate-800">
                    {row.name}
                  </th>
                  {row.cells.map((cell, index) => (
                    <td key={index} className="p-3 align-top leading-relaxed border-t border-slate-200 dark:border-slate-800">
                      <div className="space-y-1">{cell}</div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
