"use client";

import { PDFDocument } from "pdf-lib";
import { renderAllPagesToJpeg } from "./pdfjs";

export type CompressLevel = "low" | "medium" | "high";

// Her seviye için render ölçeği (çözünürlük) ve JPEG kalitesi.
const PRESETS: Record<CompressLevel, { scale: number; quality: number }> = {
  low: { scale: 1.5, quality: 0.8 }, // az sıkıştırma, yüksek kalite
  medium: { scale: 1.1, quality: 0.6 },
  high: { scale: 0.85, quality: 0.45 }, // çok sıkıştırma, düşük kalite
};

/**
 * PDF'i sayfaları görsele dönüştürerek sıkıştırır. Taranmış/görsel ağırlıklı
 * belgelerde dosya boyutunu ciddi düşürür. NOT: Metin seçilebilirliği kaybolur.
 */
export async function compressPdf(
  bytes: ArrayBuffer,
  level: CompressLevel,
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> {
  const { scale, quality } = PRESETS[level];
  const pages = await renderAllPagesToJpeg(bytes, scale, quality, onProgress);

  const out = await PDFDocument.create();
  for (const p of pages) {
    const img = await out.embedJpg(p.jpeg);
    // Orijinal sayfa boyutunu (nokta) koru.
    const page = out.addPage([p.pdfWidth, p.pdfHeight]);
    page.drawImage(img, { x: 0, y: 0, width: p.pdfWidth, height: p.pdfHeight });
  }
  return out.save();
}
