import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

/**
 * Renders the first page of a PDF to a JPEG blob.
 * Only the first page is parsed, so large PDFs stay cheap.
 */
export async function renderFirstPageThumbnail(
  file: File | ArrayBuffer,
  maxWidth = 480
): Promise<{ blob: Blob; dataUrl: string } | null> {
  try {
    const data = file instanceof File ? await file.arrayBuffer() : file;
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
    const page = await pdf.getPage(1);

    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(maxWidth / base.width, 2);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.72)
    );
    await pdf.destroy();
    if (!blob) return null;
    return { blob, dataUrl: canvas.toDataURL("image/jpeg", 0.72) };
  } catch (err) {
    console.error("Failed to render PDF thumbnail:", err);
    return null;
  }
}
