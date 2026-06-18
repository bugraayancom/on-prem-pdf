"use client";

import { useState } from "react";
import { Loader2, Download, Image as ImageIcon, X } from "lucide-react";
import Dropzone from "@/components/Dropzone";
import { imagesToPdf, downloadBytes } from "@/lib/pdf/ops";

type Img = { id: string; url: string; bytes: ArrayBuffer; type: string };
let c = 0;

export default function ResimdenPdfPage() {
  const [images, setImages] = useState<Img[]>([]);
  const [busy, setBusy] = useState(false);

  const add = async (files: File[]) => {
    const next: Img[] = [];
    for (const f of files) {
      if (!f.type.startsWith("image/")) continue;
      const bytes = await f.arrayBuffer();
      next.push({
        id: `img-${c++}`,
        url: URL.createObjectURL(f),
        bytes,
        type: f.type,
      });
    }
    setImages((p) => [...p, ...next]);
  };

  const remove = (id: string) =>
    setImages((p) => p.filter((x) => x.id !== id));

  const create = async () => {
    if (!images.length) return;
    setBusy(true);
    try {
      const bytes = await imagesToPdf(
        images.map((i) => ({ bytes: i.bytes, type: i.type })),
      );
      downloadBytes(bytes, "resimlerden-belge.pdf");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ImageIcon className="text-primary" /> Resimden PDF
        </h1>
        <p className="text-muted mt-1 text-sm">
          JPG / PNG görselleri tek bir PDF belgesine dönüştürün. Her görsel bir
          sayfa olur. İşlem tarayıcınızda yapılır.
        </p>
      </div>

      <Dropzone
        accept="image/*"
        onFiles={add}
        label="Görselleri buraya sürükleyin veya tıklayıp seçin"
        hint="JPG, PNG — birden fazla seçebilirsiniz"
      />

      {images.length > 0 && (
        <>
          <div className="mt-6 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {images.map((img, i) => (
              <div
                key={img.id}
                className="relative rounded-lg border bg-card p-1.5"
              >
                <span className="absolute top-1 left-1 z-10 text-[10px] bg-black/60 text-white rounded px-1.5 py-0.5">
                  {i + 1}
                </span>
                <button
                  onClick={() => remove(img.id)}
                  className="absolute top-1 right-1 z-10 bg-black/60 text-white rounded-full p-0.5 hover:bg-danger"
                >
                  <X size={12} />
                </button>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url}
                  alt={`Görsel ${i + 1}`}
                  className="aspect-[3/4] w-full object-cover rounded"
                />
              </div>
            ))}
          </div>

          <button
            onClick={create}
            disabled={busy}
            className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover font-medium disabled:opacity-60"
          >
            {busy ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Download size={18} />
            )}
            PDF Oluştur ve İndir
          </button>
        </>
      )}
    </div>
  );
}
