export const outName = (n) => n.replace(/\.[^.]+$/, "") + ".jpg";
export function download(item) {
  const a = Object.assign(document.createElement("a"), { href: item.out, download: outName(item.file.name) });
  document.body.append(a);
  a.click();
  a.remove();
}
// Chrome/Edge: writes are confirmed and existing files are never overwritten.
export async function saveToFolder(items) {
  const dir = await window.showDirectoryPicker({ mode: "readwrite" });
  let saved = 0, skipped = 0, failed = 0;
  for (const it of items) {
    try {
      const n = outName(it.file.name);
      if (await dir.getFileHandle(n).then(() => true, (e) => e.name !== "NotFoundError")) { skipped++; continue; }
      const w = await (await dir.getFileHandle(n, { create: true })).createWritable();
      await w.write(it.result);
      await w.close();
      saved++;
    } catch { failed++; }
  }
  return `Saved ${saved}. Skipped ${skipped} existing. Failed ${failed}.`;
}
