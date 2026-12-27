import { Worker } from "node:worker_threads";
import { isOle } from "./preview-types";

export async function legacyWordPreview(data: Uint8Array): Promise<{ text: string; truncated: boolean }> {
  if (!isOle(data)) throw new Error("Geçerli bir DOC belgesi değil.");
  // Old binary Word files are parsed outside the request thread, with memory
  // and time limits. No macros or document programs are executed.
  return new Promise((resolve, reject) => {
    const worker = new Worker(`
      const { parentPort, workerData } = require("node:worker_threads");
      const WordExtractor = require("word-extractor");
      new WordExtractor().extract(Buffer.from(workerData)).then(doc => {
        const text = doc.getBody();
        parentPort.postMessage({ text: text.slice(0, 200000), truncated: text.length > 200000 });
      }).catch(() => parentPort.postMessage({ error: true }));
    `, { eval: true, workerData: data, resourceLimits: { maxOldGenerationSizeMb: 96, maxYoungGenerationSizeMb: 32 } });
    const timer = setTimeout(() => finish(new Error("Belge önizleme süresi doldu.")), 7000);
    let settled = false;
    function finish(error?: Error, result?: { text: string; truncated: boolean }) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker.terminate();
      if (error) reject(error); else resolve(result!);
    }
    worker.once("message", (result: { text?: string; truncated?: boolean; error?: boolean }) => {
      if (result.error || typeof result.text !== "string") finish(new Error("Word belgesi okunamadı."));
      else finish(undefined, { text: result.text, truncated: !!result.truncated });
    });
    worker.once("error", () => finish(new Error("Word belgesi okunamadı.")));
    worker.once("exit", code => { if (!settled) finish(new Error(`Word önizleme durdu (${code}).`)); });
  });
}
