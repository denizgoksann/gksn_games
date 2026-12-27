"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Eye, FileText, LoaderCircle, X } from "lucide-react";
import DOMPurify from "dompurify";
import { previewKind, previewMime, type WorkerPreview, type SheetPreview } from "@/lib/preview-types";

type Preview = WorkerPreview | { kind: "image" | "pdf"; url: string } | { kind: "text" | "doc"; text: string; truncated: boolean } | { kind: "unsupported" };
type State = { loading: true } | { error: string } | { preview: Preview };
const letters = (col: number) => {
  let label = "";
  for (let n = col + 1; n; n = Math.floor((n - 1) / 26)) label = String.fromCharCode(65 + (n - 1) % 26) + label;
  return label;
};

function SheetTable({ sheet }: { sheet: SheetPreview }) {
  const width = Math.max(1, ...sheet.rows.map(row => row.length));
  return <div className="sheet-container">
    {sheet.truncated && <p className="preview-note">Büyük çalışma sayfasının ilk 150 satırı ve 30 sütunu gösteriliyor.</p>}
    {!sheet.rows.length ? <p className="preview-note">Bu çalışma sayfası boş.</p> : <div className="sheet-scroll"><table className="spreadsheet-preview"><thead><tr><th scope="col">#</th>{Array.from({ length: width }, (_, i) => <th scope="col" key={i}>{letters(i)}</th>)}</tr></thead><tbody>{sheet.rows.map((row, r) => <tr key={r}><th scope="row">{r + 1}</th>{Array.from({ length: width }, (_, c) => <td key={c}>{row[c] ?? ""}</td>)}</tr>)}</tbody></table></div>}
  </div>;
}

function PreviewContent({ preview, name }: { preview: Preview; name: string }) {
  const [sheetIndex, setSheetIndex] = useState(0);
  switch (preview.kind) {
    case "image": return <div className="image-preview"><img src={preview.url} alt={name}/></div>;
    case "pdf": return <div className="pdf-preview"><object data={preview.url} type="application/pdf" aria-label={`${name} PDF önizleme`}><p className="preview-note">Tarayıcınız PDF önizlemesini desteklemiyor. Dosyayı indirebilirsiniz.</p></object></div>;
    case "spreadsheet": return <div className="workbook-preview"><div className="sheet-tabs" role="tablist" aria-label="Çalışma sayfaları">{preview.sheets.map((s, i) => <button key={i} type="button" role="tab" aria-selected={sheetIndex === i} className={sheetIndex === i ? "sheet-tab active" : "sheet-tab"} onClick={() => setSheetIndex(i)}>{s.name}</button>)}</div>{preview.truncated && <p className="preview-note">İlk 25 çalışma sayfası gösteriliyor.</p>}<SheetTable sheet={preview.sheets[Math.min(sheetIndex, preview.sheets.length - 1)]}/></div>;
    case "docx": return <div className="document-preview"><p className="preview-note">Word belge içeriği · Sayfa düzeni ve gömülü görseller önizlemede farklı olabilir.{preview.truncated && " İçeriğin bir bölümü gösteriliyor."}</p><div className="document-paper" dangerouslySetInnerHTML={{ __html: preview.html }}/></div>;
    case "doc": return <div className="document-preview"><p className="preview-note">Word (.doc) metin önizlemesi; orijinal biçimlendirme korunmaz.{preview.truncated && " İçeriğin bir bölümü gösteriliyor."}</p><div className="document-paper"><pre>{preview.text || "Görüntülenebilen metin yok."}</pre></div></div>;
    case "text": return <div className="document-preview">{preview.truncated && <p className="preview-note">İçeriğin bir bölümü gösteriliyor.</p>}<div className="document-paper"><pre>{preview.text}</pre></div></div>;
    default: return <div className="preview-empty"><FileText size={36}/><strong>Bu dosya türü için önizleme yok.</strong><p>Dosyayı indirerek açabilirsiniz.</p></div>;
  }
}

export function FilePreview({ id, name }: { id: string; name: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State>({ loading: true });
  const kind = previewKind(name);
  const downloadUrl = `/api/files/${id}`;

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let url: string | undefined;
    let worker: Worker | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    const show = (next: State) => { if (!disposed) setState(next); };
    async function load() {
      if (kind === "unsupported") { show({ preview: { kind } }); return; }
      if (kind === "doc") {
        const response = await fetch(downloadUrl + "?preview=doc", { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Word belgesi önizlenemedi.");
        const { text, truncated } = await response.json() as { text: string; truncated: boolean };
        show({ preview: { kind, text, truncated } });
        return;
      }
      const response = await fetch(downloadUrl, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error("Dosya bulunamadı veya erişim yetkiniz yok.");
      const buffer = await response.arrayBuffer();
      if (disposed) return;
      if (kind === "image" || kind === "pdf") {
        const mime = previewMime(name, new Uint8Array(buffer));
        if (!mime) throw new Error("Dosya içeriği türüyle eşleşmiyor.");
        url = URL.createObjectURL(new Blob([buffer], { type: mime }));
        show({ preview: { kind, url } });
      } else if (kind === "text") {
        const text = new TextDecoder().decode(buffer);
        show({ preview: { kind, text: text.slice(0, 200000), truncated: text.length > 200000 } });
      } else {
        worker = new Worker(new URL("../workers/file-preview.ts", import.meta.url), { type: "module" });
        timer = setTimeout(() => { worker?.terminate(); show({ error: "Dosya önizleme süresi doldu. Dosyayı indirerek açabilirsiniz." }); }, 15000);
        worker.onmessage = (event: MessageEvent<{ result?: WorkerPreview; error?: string }>) => {
          clearTimeout(timer); worker?.terminate();
          if (!event.data.result) { show({ error: event.data.error || "Dosya okunamadı." }); return; }
          const result = event.data.result;
          if (result.kind === "docx") result.html = DOMPurify.sanitize(result.html, { ALLOWED_TAGS: ["p","h1","h2","h3","h4","h5","h6","strong","em","b","i","u","s","strike","sub","sup","br","span","ul","ol","li","table","thead","tbody","tfoot","tr","td","th","blockquote","pre","code","hr"], ALLOWED_ATTR: ["colspan","rowspan"] });
          show({ preview: result });
        };
        worker.onerror = () => { clearTimeout(timer); worker?.terminate(); show({ error: "Dosya önizlenemedi. Dosyayı indirerek açabilirsiniz." }); };
        worker.postMessage({ kind, name, buffer }, [buffer]);
      }
    }
    load().catch(error => { if (!controller.signal.aborted) show({ error: error instanceof Error ? error.message : "Önizleme yüklenemedi." }); });
    return () => { disposed = true; controller.abort(); if (url) URL.revokeObjectURL(url); worker?.terminate(); clearTimeout(timer); };
  }, [open, kind, downloadUrl, name]);

  const close = () => ref.current?.close();
  return <>
    <button type="button" className="button secondary preview-button" onClick={() => { setState({ loading: true }); setOpen(true); ref.current?.showModal(); }}><Eye size={17}/> Önizle</button>
    <dialog ref={ref} className="file-preview-modal" onClose={() => setOpen(false)} onClick={e => { if (e.target === ref.current) close(); }} aria-label={`${name} önizleme`}>
      <div className="preview-dialog-inner"><header className="preview-header"><div className="preview-header-title"><FileText size={22}/><div><h2>{name}</h2><span className="muted small">Dosya önizleme</span></div></div><div className="preview-header-actions"><a className="button secondary" href={downloadUrl} download><Download size={17}/> İndir</a><button type="button" className="button secondary" aria-label="Önizlemeyi kapat" onClick={close}><X size={20}/></button></div></header>
        <div className="preview-body">{open && ("loading" in state ? <div className="preview-empty" role="status"><LoaderCircle className="spin" size={30}/> Dosya yükleniyor...</div> : "error" in state ? <div className="preview-empty" role="alert"><FileText size={30}/><strong>Önizleme oluşturulamadı.</strong><p>{state.error}</p></div> : <PreviewContent preview={state.preview} name={name}/>)}</div>
      </div>
    </dialog>
  </>;
}
