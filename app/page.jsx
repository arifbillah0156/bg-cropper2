"use client";
import { useRef, useState } from "react";
import Card from "../components/Card";
import { faceCrop } from "../lib/crop";
import { download, outName, saveToFolder } from "../lib/download";

export default function Page() {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  // const [cfg, setCfg] = useState({
  //   model: "Xenova/modnet",
  //   lanes: 1,
  //   ratio: 0.42,
  //   centerY: 0.5,
  // });
  const [cfg, setCfg] = useState({
  model: "wonfy/BiRefNet_lite-ONNX-webgpu",
  lanes: 1,
  ratio: 0.42,
  centerY: 0.5
});
  const workers = useRef([]);
  const patch = (id, p) =>
    setItems((all) => all.map((i) => (i.id === id ? { ...i, ...p } : i)));

  function add(list) {
    const files = [...list].filter((f) =>
      /image\/(jpeg|png|webp)/.test(f.type),
    );
    if (files.length < list.length)
      setNote(`${list.length - files.length} unsupported file(s) ignored.`);
    setItems((all) => {
      const seen = new Set(all.map((i) => i.id));
      const fresh = [];
      for (const file of files) {
        const id = `${file.name}|${file.size}|${file.lastModified}`;
        if (seen.has(id)) continue;
        seen.add(id);
        fresh.push({
          id,
          file,
          url: URL.createObjectURL(file),
          status: "queued",
          adj: { zoom: 1, x: 0, y: 0 },
        });
      }
      return [...all, ...fresh];
    });
  }

  function remove(item) {
    URL.revokeObjectURL(item.url);
    if (item.out) URL.revokeObjectURL(item.out);
    setItems((all) => all.filter((i) => i.id !== item.id));
  }

  const matte = (lane, blob) =>
    new Promise((resolve, reject) => {
      const w = (workers.current[lane] ??= new Worker(
        new URL("../lib/matte.worker.js", import.meta.url),
        { type: "module" },
      ));
      w.onmessage = ({ data }) =>
        data.error ? reject(new Error(data.error)) : resolve(data.blob);
      w.onerror = () => {
        w.terminate();
        workers.current[lane] = null;
        reject(new Error("Processing worker crashed. Try 1 worker."));
      };
      w.postMessage({ blob, model: cfg.model });
    });

  async function run(list) {
    setBusy(true);
    setNote("The first run downloads the AI models, so it takes longer.");
    const queue = [...list];
    await Promise.all(
      Array.from(
        { length: cfg.model.includes("BiRefNet") ? 1 : cfg.lanes },
        async (_, lane) => {
          let item;
          while ((item = queue.shift())) {
            patch(item.id, { status: "processing", error: "", adj: item.adj });
            try {
              const { blob, warning } = await faceCrop(
                item.file,
                cfg,
                item.adj,
              );
              const result = await matte(lane, blob);
              if (item.out) URL.revokeObjectURL(item.out);
              patch(item.id, {
                status: "done",
                result,
                out: URL.createObjectURL(result),
                warning,
              });
            } catch (e) {
              patch(item.id, {
                status: "failed",
                error: e.message || "Could not read or process this image.",
              });
            }
          }
        },
      ),
    );
    workers.current.forEach((w) => w?.terminate());
    workers.current = [];
    setBusy(false);
    setNote("");
  }

  const done = items.filter((i) => i.out);
  const count = (s) => items.filter((i) => i.status === s).length;
  const finished = count("done") + count("failed");
  const clash =
    done.length -
    new Set(done.map((i) => outName(i.file.name).toLowerCase())).size;

  async function downloadAll() {
    setBusy(true);
    for (let i = 0; i < done.length; i++) {
      download(done[i]);
      setNote(`Requested ${i + 1} of ${done.length} downloads.`);
      await new Promise((r) => setTimeout(r, 500));
    }
    setNote(
      `Requested ${done.length} downloads. The browser does not report blocked ones: check your Downloads folder and allow multiple downloads if asked.`,
    );
    setBusy(false);
  }

  async function folder() {
    setBusy(true);
    try {
      setNote(await saveToFolder(done));
    } catch (e) {
      if (e.name !== "AbortError")
        setNote("Folder saving needs Chrome or Edge.");
    }
    setBusy(false);
  }

  const select = (key, label, options) => (
    <label className="flex flex-col gap-1">
      {label}
      <select
        className="rounded-md border p-2"
        disabled={busy}
        value={cfg[key]}
        onChange={(e) => {
          const value = key === "model" ? e.target.value : +e.target.value;
          setCfg({
            ...cfg,
            [key]: value,
            ...(String(value).includes("BiRefNet") && { lanes: 1 }),
          });
        }}
      >
        {options.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
  const primary =
    "rounded-lg bg-violet-600 px-4 py-2 font-medium text-white disabled:opacity-40";

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-5">
      <header>
        <h1 className="text-2xl font-semibold">Student Photo Studio by Arif Billah, IT Officer - DAMM</h1>
        <p className="text-slate-600">
          Face-centred, white background, 150 × 150 JPEG. Photos stay on this
          device.
        </p>
      </header>
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(e.dataTransfer.files);
        }}
        className="block cursor-pointer rounded-2xl border-2 border-dashed border-violet-300 p-10 text-center focus-within:ring-2 focus-within:ring-violet-500"
      >
        Drop JPG, PNG or WEBP photos here, or click to choose
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      <section className="grid gap-3 text-sm sm:grid-cols-4">
        {select("model", "Background model", [
          ["wonfy/BiRefNet_lite-ONNX-webgpu", "BiRefNet Lite (123 MB, WebGPU)"],
          ["Xenova/modnet", "MODNet (fast)"],
          ["briaai/RMBG-1.4", "RMBG-1.4 (non-commercial)"],
        ])}
        {select("lanes", "Workers", [
          [1, "1"],
          [2, "2"],
          [3, "3"],
        ])}
        {select("ratio", "Face size", [
          [0.36, "Smaller"],
          [0.42, "Standard"],
          [0.5, "Larger"],
        ])}
        {select("centerY", "Face position", [
          [0.46, "Higher"],
          [0.5, "Standard"],
          [0.54, "Lower"],
        ])}
      </section>
      <p>
        Total {items.length} · Done {count("done")} · Processing{" "}
        {count("processing")} · Failed {count("failed")}
      </p>
      <progress
        className="w-full accent-violet-600"
        max={items.length || 1}
        value={finished}
      />
      <p>{items.length ? Math.round((finished / items.length) * 100) : 0}%</p>
      <div className="flex flex-wrap gap-2">
        <button
          className={primary}
          disabled={busy || !count("queued")}
          onClick={() => run(items.filter((i) => i.status === "queued"))}
        >
          Start processing
        </button>
        <button
          className={primary}
          disabled={busy || !done.length}
          onClick={downloadAll}
        >
          Download all images
        </button>
        <button
          className={primary}
          disabled={busy || !done.length}
          onClick={folder}
        >
          Save all to a folder
        </button>
      </div>
      {clash > 0 && (
        <p className="text-amber-700">
          {clash} file(s) share an output name (such as a.png and a.jpg). Rename
          them before downloading.
        </p>
      )}
      <p role="status" className="text-sm text-slate-600">
        {note}
      </p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((i) => (
          <Card key={i.id} item={i} busy={busy} onRun={run} onRemove={remove} />
        ))}
      </ul>
    </main>
  );
}
