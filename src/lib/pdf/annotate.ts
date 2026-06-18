"use client";

import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { loadTurkishFont } from "./font";

// Açıklama tipleri. Koordinatlar ekrandaki (CSS px) overlay'e göredir;
// damgalama sırasında PDF nokta (point) birimine çevrilir.
export type TextAnno = {
  id: string;
  page: number;
  type: "text";
  x: number;
  y: number;
  text: string;
  size: number; // CSS px
  color: string; // hex
};

export type SignAnno = {
  id: string;
  page: number;
  type: "sign";
  paths: { x: number; y: number }[][]; // serbest çizim (her stroke bir dizi nokta)
  color: string;
  width: number;
};

export type HighlightAnno = {
  id: string;
  page: number;
  type: "highlight";
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
};

export type Anno = TextAnno | SignAnno | HighlightAnno;

/** Her sayfa için: ekranda gösterilen boyut ile PDF nokta boyutu. */
export type PageGeometry = Record<
  number,
  { displayWidth: number; displayHeight: number; pdfWidth: number; pdfHeight: number }
>;

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  const n = parseInt(
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h,
    16,
  );
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Açıklamaları PDF üzerine kalıcı olarak işler ve yeni byte'ları döndürür. */
export async function bakeAnnotations(
  pdfBytes: ArrayBuffer,
  annos: Anno[],
  geo: PageGeometry,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfBytes.slice(0));
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await loadTurkishFont());
  const pages = doc.getPages();

  for (const a of annos) {
    const g = geo[a.page];
    const page = pages[a.page];
    if (!g || !page) continue;
    const s = g.pdfWidth / g.displayWidth; // CSS px -> PDF point
    const H = g.pdfHeight;

    if (a.type === "text") {
      const sizePt = a.size * s;
      page.drawText(a.text || "", {
        x: a.x * s,
        y: H - a.y * s - sizePt,
        size: sizePt,
        font,
        color: hexToRgb(a.color),
      });
    } else if (a.type === "highlight") {
      page.drawRectangle({
        x: a.x * s,
        y: H - (a.y + a.h) * s,
        width: a.w * s,
        height: a.h * s,
        color: hexToRgb(a.color),
        opacity: 0.4,
      });
    } else if (a.type === "sign") {
      // Her stroke için SVG path üret. drawSvgPath SVG'nin y eksenini aşağı
      // sayar; origin'i (0, H) verince CSS koordinatları doğru eşlenir.
      for (const stroke of a.paths) {
        if (stroke.length < 2) continue;
        const d =
          `M ${stroke[0].x} ${stroke[0].y} ` +
          stroke
            .slice(1)
            .map((p) => `L ${p.x} ${p.y}`)
            .join(" ");
        page.drawSvgPath(d, {
          x: 0,
          y: H,
          scale: s,
          borderColor: hexToRgb(a.color),
          borderWidth: a.width * s,
        });
      }
    }
  }

  return doc.save();
}
