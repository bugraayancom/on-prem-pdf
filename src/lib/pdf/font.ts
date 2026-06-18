"use client";

// Türkçe karakter desteği için gömülü Unicode font (DejaVu Sans).
// pdf-lib'in yerleşik Helvetica fontu ğ, ş, İ, ı gibi karakterleri kodlayamaz.
let fontBytesPromise: Promise<ArrayBuffer> | null = null;

export function loadTurkishFont(): Promise<ArrayBuffer> {
  if (!fontBytesPromise) {
    fontBytesPromise = fetch("/fonts/DejaVuSans.ttf").then((r) => {
      if (!r.ok) throw new Error("Font yüklenemedi");
      return r.arrayBuffer();
    });
  }
  return fontBytesPromise;
}
