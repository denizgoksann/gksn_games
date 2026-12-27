export type PreviewKind = "image" | "pdf" | "spreadsheet" | "docx" | "doc" | "text" | "unsupported";
export type SheetPreview = { name: string; rows: string[][]; truncated: boolean };
export type WorkerPreview = { kind: "spreadsheet"; sheets: SheetPreview[]; truncated: boolean } | { kind: "docx"; html: string; truncated: boolean };
export function previewKind(name: string): PreviewKind {
  const ext = name.split(".").pop()?.toLowerCase();
  if (["png","jpg","jpeg","gif","webp"].includes(ext || "")) return "image";
  if (ext === "pdf") return "pdf";
  if (["xls","xlsx","csv"].includes(ext || "")) return "spreadsheet";
  if (ext === "docx") return "docx";
  if (ext === "doc") return "doc";
  if (ext === "txt" || ext === "md") return "text";
  return "unsupported";
}
const starts = (a: Uint8Array, bytes: number[]) => bytes.every((b, i) => a[i] === b);
export function isOle(a: Uint8Array) {
  return starts(a, [0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1]);
}
export function previewMime(name: string, a: Uint8Array): string | null {
  const ext = name.split(".").pop()?.toLowerCase();
  if (ext === "pdf" && starts(a, [37,80,68,70,45])) return "application/pdf";
  if (ext === "png" && starts(a, [137,80,78,71,13,10,26,10])) return "image/png";
  if ((ext === "jpg" || ext === "jpeg") && starts(a, [255,216,255])) return "image/jpeg";
  if (ext === "gif" && starts(a, [71,73,70,56]) && (a[4] === 55 || a[4] === 57) && a[5] === 97) return "image/gif";
  if (ext === "webp" && starts(a, [82,73,70,70]) && a[8] === 87 && a[9] === 69 && a[10] === 66 && a[11] === 80) return "image/webp";
  return null;
}

// OOXML packages are ZIPs. Reject encrypted, ZIP64 and oversized decompression
// declarations before opening them; parsing also runs in a cancelable worker.
export function guardOfficeZip(buffer: ArrayBuffer) {
  const d = new DataView(buffer);
  let eocd = -1;
  for (let i = d.byteLength - 22; i >= Math.max(0, d.byteLength - 65557); i--) {
    if (d.getUint32(i, true) === 0x06054b50 && i + 22 + d.getUint16(i + 20, true) === d.byteLength) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Dosya geçerli bir Office arşivi değil.");
  const entries = d.getUint16(eocd + 10, true);
  const start = d.getUint32(eocd + 16, true);
  const length = d.getUint32(eocd + 12, true);
  if (!entries || entries > 4000 || start + length > eocd || d.getUint16(eocd + 4, true) || d.getUint16(eocd + 6, true)) throw new Error("Office arşivi önizleme sınırlarını aşıyor.");
  let offset = start;
  let size = 0;
  for (let i = 0; i < entries; i++) {
    if (offset + 46 > start + length || d.getUint32(offset, true) !== 0x02014b50) throw new Error("Office arşivi bozuk.");
    if (d.getUint16(offset + 8, true) & 1) throw new Error("Şifreli dosyalar önizlenemez.");
    size += d.getUint32(offset + 24, true);
    if (size > 64 * 1024 * 1024) throw new Error("Dosya açıldığında önizleme boyut sınırını aşıyor.");
    offset += 46 + d.getUint16(offset + 28, true) + d.getUint16(offset + 30, true) + d.getUint16(offset + 32, true);
  }
  if (offset > start + length) throw new Error("Office arşivi bozuk.");
}
