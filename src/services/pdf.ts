/** Loaded only when an administrator picks a PDF, so readers never download the parser. */
export async function countPages(file: File) {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try { return (await task.promise).numPages; } finally { await task.destroy(); }
}
