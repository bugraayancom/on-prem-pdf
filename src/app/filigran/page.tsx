"use client";

import { useState } from "react";
import { Loader2, Download, Stamp, AlertCircle } from "lucide-react";
import Dropzone from "@/components/Dropzone";
import { addStamp, type StampOptions } from "@/lib/pdf/stamp";
import { downloadBytes } from "@/lib/pdf/ops";
import { pdfErrorMessage } from "@/lib/pdf/errors";

export default function FiligranPage() {
  const [file, setFile] = useState<{ bytes: ArrayBuffer; name: string } | null>(
    null,
  );
  const [opts, setOpts] = useState<StampOptions>({
    watermarkText: "GİZLİ",
    fontSize: 60,
    opacity: 0.25,
    color: "#dc2626",
    diagonal: true,
    pageNumbers: true,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError(null);
    setFile({ bytes: await f.arrayBuffer(), name: f.name });
  };

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const out = await addStamp(file.bytes, opts);
      downloadBytes(out, file.name.replace(/\.pdf$/i, "") + "-filigranli.pdf");
    } catch (e) {
      setError(pdfErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const set = <K extends keyof StampOptions>(k: K, v: StampOptions[K]) =>
    setOpts((o) => ({ ...o, [k]: v }));

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold flex items-center gap-2 mb-1">
        <Stamp className="text-primary" /> Filigran & Sayfa Numarası
      </h1>
      <p className="text-muted text-sm mb-6">
        Belgenin her sayfasına filigran (ör. &quot;GİZLİ&quot;) ve sayfa
        numarası ekleyin. İşlem tarayıcınızda yapılır.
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
          <div className="rounded-lg border bg-card p-4 text-sm font-medium truncate">
            {file.name}
          </div>

          <div className="rounded-lg border bg-card p-4 space-y-4">
            <label className="block">
              <span className="text-sm font-medium">Filigran metni</span>
              <input
                type="text"
                value={opts.watermarkText}
                onChange={(e) => set("watermarkText", e.target.value)}
                placeholder="Boş bırakırsanız yalnızca sayfa numarası eklenir"
                className="mt-1 w-full px-3 py-2 rounded border bg-background"
              />
            </label>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className="text-sm font-medium">
                  Yazı boyutu: {opts.fontSize}
                </span>
                <input
                  type="range"
                  min={20}
                  max={120}
                  value={opts.fontSize}
                  onChange={(e) => set("fontSize", Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--primary)]"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium">
                  Saydamlık: %{Math.round(opts.opacity * 100)}
                </span>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={opts.opacity * 100}
                  onChange={(e) => set("opacity", Number(e.target.value) / 100)}
                  className="mt-2 w-full accent-[var(--primary)]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <label className="flex items-center gap-2 text-sm">
                Renk
                <input
                  type="color"
                  value={opts.color}
                  onChange={(e) => set("color", e.target.value)}
                  className="w-8 h-8 rounded border bg-card p-0.5"
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={opts.diagonal}
                  onChange={(e) => set("diagonal", e.target.checked)}
                  className="accent-[var(--primary)]"
                />
                Çapraz (45°)
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={opts.pageNumbers}
                  onChange={(e) => set("pageNumbers", e.target.checked)}
                  className="accent-[var(--primary)]"
                />
                Sayfa numarası ekle
              </label>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border bg-red-50 text-red-800 p-3 text-sm">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              onClick={run}
              disabled={busy}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover font-medium disabled:opacity-60"
            >
              {busy ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Download size={18} />
              )}
              Uygula ve İndir
            </button>
            <button
              onClick={() => {
                setFile(null);
                setError(null);
              }}
              className="text-sm text-muted hover:text-danger"
            >
              Başka dosya
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
