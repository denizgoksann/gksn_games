import { guardOfficeZip, isOle, type WorkerPreview, type SheetPreview } from "../lib/preview-types";

type RequestData = { buffer: ArrayBuffer; name: string; kind: "docx" | "spreadsheet" };
type ResponseData = { result: WorkerPreview } | { error: string };
const scope = self as unknown as { onmessage: ((event: MessageEvent<RequestData>) => void) | null; postMessage(message: ResponseData): void };

scope.onmessage = async ({ data }) => {
  try {
    const ext = data.name.split(".").pop()?.toLowerCase();
    if (data.kind === "docx" || ext === "xlsx") guardOfficeZip(data.buffer);
    if (ext === "xls" && !isOle(new Uint8Array(data.buffer))) throw new Error("Dosya geçerli bir XLS çalışma kitabı değil.");
    if (data.kind === "docx") {
      const mammoth = await import("mammoth");
      const converted = await mammoth.convertToHtml({ arrayBuffer: data.buffer }, {
        includeEmbeddedStyleMap: false,
        externalFileAccess: false,
        // Render the document structure, not embedded/remote image payloads.
        convertImage: mammoth.images.imgElement(async () => ({ src: "" })),
      });
      const max = 500000;
      scope.postMessage({ result: { kind: "docx", html: converted.value.slice(0, max), truncated: converted.value.length > max } });
      return;
    }
    const XLSX = await import("@e965/xlsx");
    const workbook = XLSX.read(data.buffer, { type: "array", sheetRows: 151, cellFormula: false, cellHTML: false, cellStyles: false, bookVBA: false, cellNF: false });
    const sheets: SheetPreview[] = workbook.SheetNames.slice(0, 25).map(name => {
      const sheet = workbook.Sheets[name];
      const reference = sheet["!ref"];
      if (!reference) return { name, rows: [], truncated: false };
      const range = XLSX.utils.decode_range(reference);
      const full = sheet["!fullref"] ? XLSX.utils.decode_range(sheet["!fullref"]) : range;
      const endRow = Math.min(range.e.r, range.s.r + 149);
      const endCol = Math.min(range.e.c, range.s.c + 29);
      const rows: string[][] = [];
      for (let r = range.s.r; r <= endRow; r++) {
        const row: string[] = [];
        for (let c = range.s.c; c <= endCol; c++) {
          const cell = sheet[XLSX.utils.encode_cell({ r, c })];
          row.push(cell ? String(cell.w ?? XLSX.utils.format_cell(cell)).slice(0, 1000) : "");
        }
        rows.push(row);
      }
      return { name, rows, truncated: full.e.r > endRow || full.e.c > endCol };
    });
    if (!sheets.length) throw new Error("Görüntülenebilen çalışma sayfası bulunamadı.");
    scope.postMessage({ result: { kind: "spreadsheet", sheets, truncated: workbook.SheetNames.length > 25 } });
  } catch (error) {
    scope.postMessage({ error: error instanceof Error ? error.message.slice(0, 200) : "Dosya okunamadı." });
  }
};
