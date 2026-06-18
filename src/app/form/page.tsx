"use client";

import { useState } from "react";
import { Loader2, Download, FileSignature, AlertCircle } from "lucide-react";
import Dropzone from "@/components/Dropzone";
import { readForm, fillForm, type FormField } from "@/lib/pdf/forms";
import { downloadBytes } from "@/lib/pdf/ops";
import { pdfErrorMessage } from "@/lib/pdf/errors";

export default function FormPage() {
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [flatten, setFlatten] = useState(true);
  const [busy, setBusy] = useState(false);
  const [noForm, setNoForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError(null);
    try {
      const buf = await f.arrayBuffer();
      const found = await readForm(buf);
      setBytes(buf);
      setFields(found);
      setNoForm(found.length === 0);
    } catch (e) {
      setError(pdfErrorMessage(e));
    }
  };

  const update = (i: number, value: string | boolean) =>
    setFields((arr) =>
      arr.map((f, idx) =>
        idx === i ? ({ ...f, value } as FormField) : f,
      ),
    );

  const save = async () => {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      const out = await fillForm(bytes, fields, flatten);
      downloadBytes(out, "doldurulmus-form.pdf");
    } catch (e) {
      setError(pdfErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold flex items-center gap-2 mb-1">
        <FileSignature className="text-primary" /> Form Doldurma
      </h1>
      <p className="text-muted text-sm mb-6">
        Doldurulabilir (AcroForm) PDF formlarını açın, alanları doldurun ve
        indirin. İşlem tarayıcınızda yapılır.
      </p>

      {!bytes && (
        <Dropzone
          accept="application/pdf,.pdf"
          multiple={false}
          onFiles={load}
          label="Form içeren PDF yükleyin"
          hint="Tek dosya"
        />
      )}

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border bg-red-50 text-red-800 p-3 text-sm">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {noForm && (
        <div className="rounded-lg border bg-amber-50 text-amber-900 p-4 text-sm">
          Bu PDF&apos;de doldurulabilir form alanı bulunamadı. Metin/imza eklemek
          için <a href="/isaretle" className="underline font-medium">Açıklama &
          İmza</a> aracını kullanın.
        </div>
      )}

      {fields.length > 0 && (
        <>
          <div className="space-y-4">
            {fields.map((f, i) => (
              <div key={f.name + i} className="rounded-lg border bg-card p-4">
                <label className="block text-sm font-medium mb-1.5">
                  {f.name}
                </label>

                {f.kind === "text" && (
                  <input
                    type="text"
                    value={f.value}
                    onChange={(e) => update(i, e.target.value)}
                    className="w-full px-3 py-2 rounded border bg-background"
                  />
                )}

                {f.kind === "checkbox" && (
                  <label className="inline-flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={f.value}
                      onChange={(e) => update(i, e.target.checked)}
                      className="accent-[var(--primary)] w-4 h-4"
                    />
                    İşaretli
                  </label>
                )}

                {(f.kind === "dropdown" || f.kind === "radio") && (
                  <select
                    value={f.value}
                    onChange={(e) => update(i, e.target.value)}
                    className="w-full px-3 py-2 rounded border bg-background"
                  >
                    <option value="">— Seçiniz —</option>
                    {f.options.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-sm text-muted">
              <input
                type="checkbox"
                checked={flatten}
                onChange={(e) => setFlatten(e.target.checked)}
                className="accent-[var(--primary)]"
              />
              Düzenlenemez yap (flatten)
            </label>
            <button
              onClick={save}
              disabled={busy}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover font-medium disabled:opacity-60"
            >
              {busy ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Download size={18} />
              )}
              Doldur ve İndir
            </button>
          </div>
        </>
      )}
    </div>
  );
}
