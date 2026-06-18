"use client";

import { useState } from "react";
import { Loader2, Download, Minimize2, AlertCircle } from "lucide-react";
import Dropzone from "@/components/Dropzone";
import { compressPdf, type CompressLevel } from "@/lib/pdf/compress";
import { downloadBytes } from "@/lib/pdf/ops";
import { pdfErrorMessage } from "@/lib/pdf/errors";

const LEVELS: { id: CompressLevel; label: string; desc: string }[] = [
  { id: "low", label: "Az", desc: "Yüksek kalite, küçük boyut kazancı" },
  { id: "medium", label: "Orta", desc: "Dengeli (önerilen)" },
  { id: "high", label: "Çok", desc: "En küçük boyut, düşük kalite" },
];

const fmt = (b: number) =>
  b < 1024 * 1024
    ? `${(b / 1024).toFixed(0)} KB`
    : `${(b / 1024 / 1024).toFixed(2)} MB`;

export default function SikistirPage() {
  const [file, setFile] = useState<{ bytes: ArrayBuffer; name: string; size: number } | null>(
    null,
  );
  const [level, setLevel] = useState<CompressLevel>("medium");
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState<{ bytes: Uint8Array; size: number } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  const load = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError(null);
    setResult(null);
    const bytes = await f.arrayBuffer();
    setFile({ bytes, name: f.name, size: f.size });
  };

  const run = async () => {
    if (!file) return;
    setError(null);
    setResult(null);
    setProgress("Başlatılıyor…");
    try {
      const out = await compressPdf(file.bytes, level, (d, t) =>
        setProgress(`Sayfa ${d}/${t} işleniyor…`),
      );
      setResult({ bytes: out, size: out.byteLength });
    } catch (e) {
      setError(pdfErrorMessage(e));
    } finally {
      setProgress(null);
    }
  };

  const save = () => {
    if (!result || !file) return;
    downloadBytes(result.bytes, file.name.replace(/\.pdf$/i, "") + "-sikistirilmis.pdf");
  };

  const ratio =
    result && file ? Math.max(0, 100 - (result.size / file.size) * 100) : 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold flex items-center gap-2 mb-1">
        <Minimize2 className="text-primary" /> PDF Sıkıştır
      </h1>
      <p className="text-muted text-sm mb-6">
        Dosya boyutunu küçültür (e-posta ekleri için idealdir). Sayfalar görsele
        dönüştürülür; işlem tarayıcınızda yapılır.
      </p>

      {!file && (
        <Dropzone
          accept="application/pdf,.pdf"
          multiple={false}
          onFiles={load}
          label="PDF yükleyin"
          hint="Tek dosya"
        />
      )}

      {file && (
        <div className="space-y-5">
          <div className="rounded-lg border bg-card p-4 text-sm flex items-center justify-between">
            <span className="font-medium truncate">{file.name}</span>
            <span className="text-muted">{fmt(file.size)}</span>
          </div>

          <div>
            <div className="text-sm font-medium mb-2">Sıkıştırma seviyesi</div>
            <div className="grid grid-cols-3 gap-2">
              {LEVELS.map((l) => (
                <button
                  key={l.id}
                  onClick={() => setLevel(l.id)}
                  className={`rounded-lg border p-3 text-left ${
                    level === l.id
                      ? "border-primary ring-2 ring-primary bg-primary/5"
                      : "bg-card hover:border-primary/60"
                  }`}
                >
                  <div className="font-semibold text-sm">{l.label}</div>
                  <div className="text-xs text-muted mt-0.5">{l.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={run}
              disabled={progress !== null}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover font-medium disabled:opacity-60"
            >
              {progress ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Minimize2 size={18} />
              )}
              Sıkıştır
            </button>
            <button
              onClick={() => {
                setFile(null);
                setResult(null);
                setError(null);
              }}
              className="text-sm text-muted hover:text-danger"
            >
              Başka dosya
            </button>
            {progress && <span className="text-sm text-primary">{progress}</span>}
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border bg-red-50 text-red-800 p-3 text-sm">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="rounded-lg border bg-green-50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span>
                  {fmt(file.size)} → <strong>{fmt(result.size)}</strong>
                </span>
                <span
                  className={`font-semibold ${ratio > 0 ? "text-success" : "text-danger"}`}
                >
                  {ratio > 0 ? `%${ratio.toFixed(0)} küçüldü` : "Boyut artmış"}
                </span>
              </div>
              {ratio <= 0 && (
                <p className="text-xs text-muted mt-1">
                  Bu belge zaten optimize. Daha düşük bir seviye deneyin veya
                  orijinali kullanın.
                </p>
              )}
              <button
                onClick={save}
                className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover text-sm font-medium"
              >
                <Download size={16} /> İndir
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
