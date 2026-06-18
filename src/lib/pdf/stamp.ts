"use client";

import { PDFDocument, degrees, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { loadTurkishFont } from "./font";

export type StampOptions = {
  watermarkText: string;
  fontSize: number;
  opacity: number; // 0..1
  color: string; // hex
  diagonal: boolean;
  pageNumbers: boolean;
};

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  const v = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(v, 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** PDF'in her sayfasına filigran metni ve/veya sayfa numarası ekler. */
export async function addStamp(
  bytes: ArrayBuffer,
  opts: StampOptions,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes.slice(0));
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await loadTurkishFont());
  const color = hexToRgb(opts.color);
  const pages = doc.getPages();
  const theta = (45 * Math.PI) / 180;

  pages.forEach((page, i) => {
    const { width, height } = page.getSize();

    if (opts.watermarkText.trim()) {
      const tw = font.widthOfTextAtSize(opts.watermarkText, opts.fontSize);
      if (opts.diagonal) {
        // Metnin orta noktasını sayfa merkezine hizala (45° döndürülmüş).
        const x = width / 2 - (tw / 2) * Math.cos(theta);
        const y = height / 2 - (tw / 2) * Math.sin(theta);
        page.drawText(opts.watermarkText, {
          x,
          y,
          size: opts.fontSize,
          font,
          color,
          opacity: opts.opacity,
          rotate: degrees(45),
        });
      } else {
        page.drawText(opts.watermarkText, {
          x: width / 2 - tw / 2,
          y: height / 2,
          size: opts.fontSize,
          font,
          color,
          opacity: opts.opacity,
        });
      }
    }

    if (opts.pageNumbers) {
      const label = `${i + 1} / ${pages.length}`;
      const size = 10;
      const w = font.widthOfTextAtSize(label, size);
      page.drawText(label, {
        x: width / 2 - w / 2,
        y: 18,
        size,
        font,
        color: rgb(0.3, 0.3, 0.3),
      });
    }
  });

  return doc.save();
}
