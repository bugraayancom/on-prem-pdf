"use client";

// pdf.js yalnızca tarayıcıda çalışır (DOMMatrix vb. gerektirir). Bu yüzden
// modül seviyesinde değil, fonksiyon içinde dinamik olarak import ediyoruz.
// Böylece sunucu tarafı render (SSR) sırasında yüklenmeye çalışılmaz.
type PdfJs = typeof import("pdfjs-dist");
let pdfjsPromise: Promise<PdfJs> | null = null;

async function getPdfjs(): Promise<PdfJs> {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((mod) => {
      // Worker yereldan yüklenir — internet/CDN bağımlılığı yoktur.
      mod.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();
      return mod;
    });
  }
  return pdfjsPromise;
}

export type LoadedPdf = {
  numPages: number;
  getThumbnail: (pageIndex: number, maxWidth?: number) => Promise<string>;
  getPageSize: (pageIndex: number) => Promise<{ width: number; height: number }>;
  destroy: () => Promise<void>;
};

/** Bir PDF'i pdf.js ile yükler; sayfa küçük resimleri üretmek için kullanılır. */
export async function loadPdfForPreview(data: ArrayBuffer): Promise<LoadedPdf> {
  const pdfjs = await getPdfjs();
  // pdf.js veriyi transfer eder; orijinal buffer'ı bozmamak için kopya veriyoruz.
  const loadingTask = pdfjs.getDocument({ data: data.slice(0) });
  const doc = await loadingTask.promise;

  return {
    numPages: doc.numPages,
    async getThumbnail(pageIndex, maxWidth = 220) {
      const page = await doc.getPage(pageIndex + 1);
      const base = page.getViewport({ scale: 1 });
      const scale = maxWidth / base.width;
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d")!;
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const url = canvas.toDataURL("image/png");
      page.cleanup();
      return url;
    },
    async getPageSize(pageIndex) {
      const page = await doc.getPage(pageIndex + 1);
      const vp = page.getViewport({ scale: 1 });
      return { width: vp.width, height: vp.height };
    },
    async destroy() {
      await loadingTask.destroy();
    },
  };
}

/** Tek bir sayfayı OCR için yüksek çözünürlükte canvas'a render eder. */
export async function renderPageToCanvas(
  data: ArrayBuffer,
  pageIndex: number,
  scale = 2,
): Promise<HTMLCanvasElement> {
  const pdfjs = await getPdfjs();
  const loadingTask = pdfjs.getDocument({ data: data.slice(0) });
  const doc = await loadingTask.promise;
  const page = await doc.getPage(pageIndex + 1);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext("2d")!;
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  await loadingTask.destroy();
  return canvas;
}

/** Bir sayfayı belirtilen genişlikte render eder; düzenleme overlay'i için boyut bilgisiyle döner. */
export async function renderPageImage(
  data: ArrayBuffer,
  pageIndex: number,
  targetWidth = 850,
): Promise<{
  dataUrl: string;
  displayWidth: number;
  displayHeight: number;
  pdfWidth: number;
  pdfHeight: number;
}> {
  const pdfjs = await getPdfjs();
  const loadingTask = pdfjs.getDocument({ data: data.slice(0) });
  const doc = await loadingTask.promise;
  const page = await doc.getPage(pageIndex + 1);
  const base = page.getViewport({ scale: 1 });
  const scale = targetWidth / base.width;
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext("2d")!;
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  const dataUrl = canvas.toDataURL("image/png");
  await loadingTask.destroy();
  return {
    dataUrl,
    displayWidth: canvas.width,
    displayHeight: canvas.height,
    pdfWidth: base.width,
    pdfHeight: base.height,
  };
}

export async function getPdfPageCount(data: ArrayBuffer): Promise<number> {
  const pdfjs = await getPdfjs();
  const loadingTask = pdfjs.getDocument({ data: data.slice(0) });
  const doc = await loadingTask.promise;
  const n = doc.numPages;
  await loadingTask.destroy();
  return n;
}
