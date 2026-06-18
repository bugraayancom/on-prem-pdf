"use client";

import { useState } from "react";
import { Loader2, FileType, Download, AlertCircle } from "lucide-react";
import Dropzone from "@/components/Dropzone";

export default function DonusturPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const convert = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/donustur", { method: "POST", body: fd });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Hata: ${res.status}`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name.replace(/\.[^.]+$/, "") + ".pdf";
      a.click();
      URL.revokeObjectURL(url);
      setDone(a.download);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold flex items-center gap-2 mb-1">
        <FileType className="text-primary" /> Office → PDF Dönüştürme
      </h1>
      <p className="text-muted text-sm mb-6">
        Word, Excel, PowerPoint ve OpenDocument dosyalarını PDF&apos;e
        dönüştürün. Bu işlem kurum sunucusunda (LibreOffice) yapılır.
      </p>

      <Dropzone
        accept=".docx,.doc,.xlsx,.xls,.pptx,.ppt,.odt,.ods,.rtf,.txt"
        multiple={false}
        onFiles={convert}
        label="Office dosyası yükleyin"
        hint="Word / Excel / PowerPoint / ODF"
      />

      {busy && (
        <div className="mt-4 flex items-center gap-2 text-sm text-primary">
          <Loader2 className="animate-spin" size={16} /> Dönüştürülüyor…
        </div>
      )}

      {done && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border bg-green-50 text-green-800 p-3 text-sm">
          <Download size={16} /> {done} indirildi.
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border bg-red-50 text-red-800 p-3 text-sm">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="mt-8 rounded-lg border bg-card p-4 text-xs text-muted leading-relaxed">
        <strong className="text-foreground">Kurulum notu:</strong> Bu özellik
        sunucuda LibreOffice gerektirir. Windows sunucuya{" "}
        <a
          href="https://www.libreoffice.org/download/download/"
          className="underline"
        >
          LibreOffice
        </a>{" "}
        kurun ve <code>soffice.exe</code> yolunu <code>SOFFICE_PATH</code> ortam
        değişkenine ekleyin (ör.{" "}
        <code>C:\Program Files\LibreOffice\program\soffice.exe</code>).
      </div>
    </div>
  );
}
