import { useState } from "react";
import { download } from "../lib/download";

export default function Card({ item, busy, onRun, onRemove }) {
  const [adj, setAdj] = useState(item.adj);
  const btn = "rounded-md border px-2 py-1 disabled:opacity-40";
  return (
    <li className="rounded-xl border border-slate-200 p-3 text-xs [content-visibility:auto] [contain-intrinsic-size:260px]">
      <div className="flex items-end justify-center gap-2">
        <img src={item.url} alt="Original" loading="lazy" className="h-16 w-16 rounded object-cover" />
        {item.out && <img src={item.out} alt="Processed" width="150" height="150" className="border" />}
      </div>
      <p className="mt-2 truncate font-medium" title={item.file.name}>{item.file.name}</p>
      <p className={item.status === "failed" ? "text-red-600" : "text-slate-500"}>{item.status}. {item.error || item.warning}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        {item.out && <button className={btn} onClick={() => download(item)}>Download</button>}
        {item.status === "failed" && <button className={btn} disabled={busy} onClick={() => onRun([item])}>Retry</button>}
        <button className={btn} disabled={busy} onClick={() => onRemove(item)}>Remove</button>
      </div>
      {item.status !== "queued" && (
        <details className="mt-2">
          <summary>Adjust crop</summary>
          {[["zoom", 0.6, 1.8], ["x", -0.3, 0.3], ["y", -0.3, 0.3]].map(([k, min, max]) => (
            <label key={k} className="flex items-center gap-2">
              <span className="w-8">{k}</span>
              <input type="range" min={min} max={max} step="0.02" value={adj[k]} className="w-full accent-violet-600"
                onChange={(e) => setAdj({ ...adj, [k]: +e.target.value })} />
            </label>
          ))}
          <button className={btn} disabled={busy} onClick={() => onRun([{ ...item, adj }])}>Apply</button>
        </details>
      )}
    </li>
  );
}
