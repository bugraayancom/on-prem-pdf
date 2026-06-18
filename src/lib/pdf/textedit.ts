"use client";

import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { loadTurkishFont } from "./font";

export type TextEdit = {
  x: number;
  y: number;
  width: number;
  fontSize: number;
  str: string;
};

/**
 * Değiştirilen metin parçalarını PDF'e işler: orijinal metni beyaz dikdörtgenle
 * kapatır ve yeni metni aynı konuma yazar.
 *
 * Sınırlama: Beyaz zemin + tek renk metin belgelerinde en iyi sonucu verir.
 * Orijinal yazı tipi birebir eşlenmez (gömülü Türkçe font kullanılır).
 */
export async function bakeTextEdits(
  bytes: ArrayBuffer,
  editsByPage: Record<number, TextEdit[]>,
  textColor: string = "#000000",
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes.slice(0));
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await loadTurkishFont());
  const pages = doc.getPages();

  const c = textColor.replace("#", "");
  const n = parseInt(c.length === 3 ? c.split("").map((x) => x + x).join("") : c, 16);
  const color = rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);

  for (const [pageStr, edits] of Object.entries(editsByPage)) {
    const page = pages[Number(pageStr)];
    if (!page) continue;
    for (const e of edits) {
      const fs = e.fontSize;
      const newW = font.widthOfTextAtSize(e.str || "", fs);
      const coverW = Math.max(e.width, newW) + fs * 0.3;
      // Orijinal metni kapat
      page.drawRectangle({
        x: e.x - 1,
        y: e.y - fs * 0.28,
        width: coverW,
        height: fs * 1.22,
        color: rgb(1, 1, 1),
      });
      // Yeni metni yaz
      if (e.str.trim()) {
        page.drawText(e.str, { x: e.x, y: e.y, size: fs, font, color });
      }
    }
  }

  return doc.save();
}
