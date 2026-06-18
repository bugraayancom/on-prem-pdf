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

export type TextItem = {
  id: number;
  str: string;
  // Ekran (overlay) koordinatları — CSS px
  screen: { left: number; top: number; width: number; fontSize: number };
  // PDF koordinatları (nokta) — pdf-lib ile damgalamak için
  pdf: { x: number; y: number; width: number; fontSize: number };
};

/** Bir sayfanın arka plan görüntüsünü ve düzenlenebilir metin parçalarını çıkarır. */
export async function extractTextItems(
  data: ArrayBuffer,
  pageIndex: number,
  targetWidth = 850,
): Promise<{
  dataUrl: string;
  displayWidth: number;
  displayHeight: number;
  pdfWidth: number;
  pdfHeight: number;
  items: TextItem[];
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

  const content = await page.getTextContent();
  const items: TextItem[] = [];
  let id = 0;
  for (const raw of content.items) {
    if (!("str" in raw) || !raw.str.trim()) continue;
    const t = raw.transform as number[]; // PDF user-space transform
    const pdfFontSize = Math.hypot(t[2], t[3]) || t[3] || 10;
    const pdfX = t[4];
    const pdfY = t[5];
    // Ekran koordinatı: viewport dönüşümünü uygula.
    const tx = pdfjs.Util.transform(viewport.transform, t);
    const screenFont = Math.hypot(tx[2], tx[3]) || pdfFontSize * scale;
    items.push({
      id: id++,
      str: raw.str,
      screen: {
        left: tx[4],
        top: tx[5] - screenFont, // baseline -> üst kenar
        width: raw.width * scale,
        fontSize: screenFont,
      },
      pdf: { x: pdfX, y: pdfY, width: raw.width, fontSize: pdfFontSize },
    });
  }

  await loadingTask.destroy();
  return {
    dataUrl,
    displayWidth: canvas.width,
    displayHeight: canvas.height,
    pdfWidth: base.width,
    pdfHeight: base.height,
    items,
  };
}

/**
 * Tüm sayfaların metin parçalarını çıkarır (render etmeden — hızlı).
 * Her sayfa için, extractTextItems ile AYNI sıra ve filtreyle metin dizisi döner;
 * böylece i. parçanın id'si = i olur (arama için indeks oluşturmada kullanılır).
 */
export async function extractAllText(data: ArrayBuffer): Promise<string[][]> {
  const pdfjs = await getPdfjs();
  const loadingTask = pdfjs.getDocument({ data: data.slice(0) });
  const doc = await loadingTask.promise;
  const out: string[][] = [];
  for (let i = 0; i < doc.numPages; i++) {
    const page = await doc.getPage(i + 1);
    const content = await page.getTextContent();
    const strs: string[] = [];
    for (const raw of content.items) {
      if (!("str" in raw) || !raw.str.trim()) continue;
      strs.push(raw.str);
    }
    out.push(strs);
    page.cleanup();
  }
  await loadingTask.destroy();
  return out;
}

/** Tüm sayfaları JPEG'e render eder (sıkıştırma için). Belge bir kez açılır. */
export async function renderAllPagesToJpeg(
  data: ArrayBuffer,
  scale: number,
  quality: number,
  onProgress?: (done: number, total: number) => void,
): Promise<{ jpeg: Uint8Array; pdfWidth: number; pdfHeight: number }[]> {
  const pdfjs = await getPdfjs();
  const loadingTask = pdfjs.getDocument({ data: data.slice(0) });
  const doc = await loadingTask.promise;
  const out: { jpeg: Uint8Array; pdfWidth: number; pdfHeight: number }[] = [];

  for (let i = 0; i < doc.numPages; i++) {
    const page = await doc.getPage(i + 1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d")!;
    // Saydam alanların siyah olmaması için beyaz arka plan.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const bin = atob(dataUrl.split(",")[1]);
    const bytes = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
    out.push({ jpeg: bytes, pdfWidth: base.width, pdfHeight: base.height });
    page.cleanup();
    onProgress?.(i + 1, doc.numPages);
  }

  await loadingTask.destroy();
  return out;
}

export async function getPdfPageCount(data: ArrayBuffer): Promise<number> {
  const pdfjs = await getPdfjs();
  const loadingTask = pdfjs.getDocument({ data: data.slice(0) });
  const doc = await loadingTask.promise;
  const n = doc.numPages;
  await loadingTask.destroy();
  return n;
}
