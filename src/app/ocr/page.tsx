"use client";

import { useState } from "react";
import { Loader2, Copy, Download, ScanText, AlertCircle } from "lucide-react";
import Dropzone from "@/components/Dropzone";
import { renderPageToCanvas, getPdfPageCount } from "@/lib/pdf/pdfjs";
import { pdfErrorMessage } from "@/lib/pdf/errors";

export default function OcrPage() {
  const [text, setText] = useState("");
  const [progress, setProgress] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const run = async (incoming: File[]) => {
    const file = incoming[0];
    if (!file) return;
    setFileName(file.name.replace(/\.[^.]+$/, ""));
    setText("");
    setError(null);
    setProgress("Hazırlanıyor…");

    const { createWorker } = await import("tesseract.js");
    // Türkçe + İngilizce dil modeli. Tam çevrimdışı kurulum için dil
    // dosyaları kurum sunucusunda barındırılabilir (langPath).
    const worker = await createWorker("tur+eng", undefined, {
      logger: (m) => {
        if (m.status === "recognizing text") {
          setProgress(`Metin tanınıyor… %${Math.round(m.progress * 100)}`);
        } else {
          setProgress(m.status);
        }
      },
    });

    try {
      const isPdf = file.name.toLowerCase().endsWith(".pdf");
      let result = "";

      if (isPdf) {
        const bytes = await file.arrayBuffer();
        const pageCount = await getPdfPageCount(bytes);
        for (let i = 0; i < pageCount; i++) {
          setProgress(`Sayfa ${i + 1}/${pageCount} işleniyor…`);
          const canvas = await renderPageToCanvas(bytes, i, 2);
          const { data } = await worker.recognize(canvas);
          result += `\n\n----- Sayfa ${i + 1} -----\n${data.text.trim()}`;
        }
      } else {
        const { data } = await worker.recognize(file);
        result = data.text;
      }

      setText(result.trim());
    } catch (e) {
      setError(pdfErrorMessage(e));
    } finally {
      await worker.terminate();
      setProgress(null);
    }
  };

  const downloadTxt = () => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName || "metin"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ScanText className="text-primary" /> Metne Çevir (OCR)
        </h1>
        <p className="text-muted mt-1 text-sm">
          Taranmış PDF veya görsellerdeki yazıyı metne dönüştürür (Türkçe +
          İngilizce). İşlem tarayıcınızda yapılır; belgeniz sunucuya gönderilmez.
        </p>
      </div>

      <Dropzone
        accept="application/pdf,.pdf,image/*"
        multiple={false}
        onFiles={run}
        label="PDF veya görsel yükleyin"
        hint="JPG, PNG veya taranmış PDF"
      />

      {progress && (
        <div className="mt-4 flex items-center gap-2 text-sm text-primary">
          <Loader2 className="animate-spin" size={16} /> {progress}
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border bg-red-50 text-red-800 p-3 text-sm">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {text && (
        <div className="mt-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold">Tanınan Metin</h2>
            <div className="flex gap-2">
              <button
                onClick={() => navigator.clipboard.writeText(text)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border bg-card hover:border-primary text-sm"
              >
                <Copy size={15} /> Kopyala
              </button>
              <button
                onClick={downloadTxt}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover text-sm"
              >
                <Download size={15} /> .txt indir
              </button>
            </div>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full h-96 rounded-lg border bg-card p-4 text-sm font-mono leading-relaxed"
          />
        </div>
      )}
    </div>
  );
}
