"use client";

import { PDFDocument, degrees } from "pdf-lib";

/** Editördeki tek bir sayfayı temsil eder (kaynak dosya + kaynak sayfa + dönme). */
export type PageItem = {
  id: string;
  fileId: string;
  sourcePageIndex: number;
  rotation: number; // 0 | 90 | 180 | 270 (kullanıcının eklediği ek dönme)
  thumbnail: string;
};

export type SourceFile = {
  id: string;
  name: string;
  bytes: ArrayBuffer;
};

/**
 * Verilen sayfa listesinden yeni bir PDF üretir.
 * Sayfalar listedeki sıraya göre kopyalanır, kullanıcı dönmeleri uygulanır.
 */
export async function buildPdf(
  pages: PageItem[],
  files: Record<string, SourceFile>,
): Promise<Uint8Array> {
  const out = await PDFDocument.create();

  // Her kaynak dosyayı bir kez yükleyip önbelleğe alıyoruz.
  const loaded: Record<string, PDFDocument> = {};
  async function getDoc(fileId: string) {
    if (!loaded[fileId]) {
      loaded[fileId] = await PDFDocument.load(files[fileId].bytes.slice(0));
    }
    return loaded[fileId];
  }

  for (const p of pages) {
    const src = await getDoc(p.fileId);
    const [copied] = await out.copyPages(src, [p.sourcePageIndex]);
    if (p.rotation) {
      const current = copied.getRotation().angle;
      copied.setRotation(degrees((current + p.rotation) % 360));
    }
    out.addPage(copied);
  }

  return out.save();
}

/** JPG/PNG görsellerden tek bir PDF oluşturur (her görsel bir sayfa). */
export async function imagesToPdf(
  images: { bytes: ArrayBuffer; type: string }[],
): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const img of images) {
    const embedded = img.type.includes("png")
      ? await out.embedPng(img.bytes)
      : await out.embedJpg(img.bytes);
    const page = out.addPage([embedded.width, embedded.height]);
    page.drawImage(embedded, {
      x: 0,
      y: 0,
      width: embedded.width,
      height: embedded.height,
    });
  }
  return out.save();
}

/** Üretilen PDF byte'larını tarayıcıda indirir. */
export function downloadBytes(bytes: Uint8Array, filename: string) {
  const ab = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(ab).set(bytes);
  const blob = new Blob([ab], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
