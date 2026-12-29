/** pdf.js is loaded on demand, so pages without a PDF stay light. */
async function library() {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

export async function countPages(file: File) {
  const task = (await library()).getDocument({ data: await file.arrayBuffer() });
  try { return (await task.promise).numPages; } finally { await task.destroy(); }
}

/** Downloads the whole file first: the signed link expires after 5 minutes, long before a reader finishes. */
export async function openPdf(url: string, onProgress: (percent: number) => void, signal?: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok || !response.body) throw new Error(`download ${response.status}`);
  const total = Number(response.headers.get("content-length"));
  const chunks: BlobPart[] = [];
  let loaded = 0;
  for (const reader = response.body.getReader(); ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    if (total) onProgress(Math.min(100, Math.round((loaded / total) * 100)));
  }
  const task = (await library()).getDocument({ data: await new Blob(chunks).arrayBuffer() });
  return { pdf: await task.promise, close: () => void task.destroy() };
}
