"use client";

import { useState, useCallback } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import {
  RotateCw,
  Trash2,
  Download,
  FileDown,
  Plus,
  Loader2,
  AlertCircle,
} from "lucide-react";
import Dropzone from "@/components/Dropzone";
import SortablePage from "@/components/SortablePage";
import { loadPdfForPreview } from "@/lib/pdf/pdfjs";
import {
  buildPdf,
  downloadBytes,
  type PageItem,
  type SourceFile,
} from "@/lib/pdf/ops";
import { pdfErrorMessage } from "@/lib/pdf/errors";

let idCounter = 0;
const uid = (p: string) => `${p}-${Date.now()}-${idCounter++}`;

export default function DuzenlePage() {
  const [files, setFiles] = useState<Record<string, SourceFile>>({});
  const [pages, setPages] = useState<PageItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const addFiles = useCallback(async (incoming: File[]) => {
    setLoading(true);
    setError(null);
    const failed: string[] = [];
    let added = 0;
    try {
      for (const file of incoming) {
        if (!file.name.toLowerCase().endsWith(".pdf")) {
          failed.push(`${file.name} (PDF değil)`);
          continue;
        }
        try {
          const bytes = await file.arrayBuffer();
          const fileId = uid("file");
          const source: SourceFile = { id: fileId, name: file.name, bytes };

          const preview = await loadPdfForPreview(bytes);
          const newPages: PageItem[] = [];
          for (let i = 0; i < preview.numPages; i++) {
            const thumb = await preview.getThumbnail(i);
            newPages.push({
              id: uid("pg"),
              fileId,
              sourcePageIndex: i,
              rotation: 0,
              thumbnail: thumb,
            });
          }
          await preview.destroy();

          setFiles((f) => ({ ...f, [fileId]: source }));
          setPages((p) => [...p, ...newPages]);
          added++;
        } catch (e) {
          failed.push(`${file.name}: ${pdfErrorMessage(e)}`);
        }
      }
      if (failed.length) {
        setError(
          (added ? "Bazı dosyalar eklenemedi — " : "") + failed.join(" · "),
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    setPages((p) => {
      const from = p.findIndex((x) => x.id === active.id);
      const to = p.findIndex((x) => x.id === over.id);
      return arrayMove(p, from, to);
    });
  };

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const rotatePage = (id: string, dir: 1 | -1) =>
    setPages((p) =>
      p.map((x) =>
        x.id === id ? { ...x, rotation: (x.rotation + dir * 90 + 360) % 360 } : x,
      ),
    );

  const deletePage = (id: string) => {
    setPages((p) => p.filter((x) => x.id !== id));
    setSelected((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
  };

  const rotateSelected = () =>
    setPages((p) =>
      p.map((x) =>
        selected.has(x.id) ? { ...x, rotation: (x.rotation + 90) % 360 } : x,
      ),
    );

  const deleteSelected = () => {
    setPages((p) => p.filter((x) => !selected.has(x.id)));
    setSelected(new Set());
  };

  const selectAll = () => {
    if (selected.size === pages.length) setSelected(new Set());
    else setSelected(new Set(pages.map((p) => p.id)));
  };

  const save = async (onlySelected: boolean) => {
    const target = onlySelected
      ? pages.filter((p) => selected.has(p.id))
      : pages;
    if (!target.length) return;
    setBusy(onlySelected ? "extract" : "save");
    try {
      const bytes = await buildPdf(target, files);
      downloadBytes(
        bytes,
        onlySelected ? "secili-sayfalar.pdf" : "duzenlenmis.pdf",
      );
    } finally {
      setBusy(null);
    }
  };

  const reset = () => {
    setPages([]);
    setFiles({});
    setSelected(new Set());
  };

  const fileNames = Object.values(files).map((f) => f.name);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Sayfa Düzenle</h1>
        <p className="text-muted mt-1 text-sm">
          PDF yükleyin; sayfaları sürükleyerek sıralayın, döndürün, silin veya
          birden çok dosyayı birleştirin. Tüm işlemler tarayıcınızda yapılır.
        </p>
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border bg-red-50 text-red-800 p-3 text-sm">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {pages.length === 0 ? (
        <Dropzone
          accept="application/pdf,.pdf"
          onFiles={addFiles}
          label="PDF dosyalarını buraya sürükleyin veya tıklayıp seçin"
          hint="Birden fazla dosya seçerek birleştirebilirsiniz"
        />
      ) : (
        <>
          {/* Araç çubuğu */}
          <div className="sticky top-14 z-30 -mx-4 px-4 py-3 bg-background/80 backdrop-blur border-b mb-4 flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border bg-card hover:border-primary cursor-pointer text-sm font-medium">
              <Plus size={16} /> PDF Ekle
              <input
                type="file"
                accept="application/pdf,.pdf"
                multiple
                hidden
                onChange={(e) =>
                  e.target.files && addFiles(Array.from(e.target.files))
                }
              />
            </label>

            <button
              onClick={selectAll}
              className="px-3 py-2 rounded-lg border bg-card hover:border-primary text-sm font-medium"
            >
              {selected.size === pages.length ? "Seçimi Kaldır" : "Tümünü Seç"}
            </button>

            <button
              onClick={rotateSelected}
              disabled={!selected.size}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border bg-card hover:border-primary text-sm font-medium disabled:opacity-40"
            >
              <RotateCw size={16} /> Döndür
            </button>

            <button
              onClick={deleteSelected}
              disabled={!selected.size}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border bg-card hover:border-danger hover:text-danger text-sm font-medium disabled:opacity-40"
            >
              <Trash2 size={16} /> Sil
            </button>

            <div className="flex-1" />

            <span className="text-xs text-muted hidden md:block mr-1">
              {pages.length} sayfa · {fileNames.length} dosya
              {selected.size > 0 && ` · ${selected.size} seçili`}
            </span>

            <button
              onClick={() => save(true)}
              disabled={!selected.size || busy !== null}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border bg-card hover:border-primary text-sm font-medium disabled:opacity-40"
            >
              {busy === "extract" ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <FileDown size={16} />
              )}
              Seçilenleri İndir
            </button>

            <button
              onClick={() => save(false)}
              disabled={busy !== null}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover text-sm font-medium disabled:opacity-60"
            >
              {busy === "save" ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Download size={16} />
              )}
              PDF Olarak İndir
            </button>
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEnd}
          >
            <SortableContext
              items={pages.map((p) => p.id)}
              strategy={rectSortingStrategy}
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {pages.map((p, i) => (
                  <SortablePage
                    key={p.id}
                    page={p}
                    index={i}
                    selected={selected.has(p.id)}
                    onToggle={() => toggle(p.id)}
                    onRotate={(dir) => rotatePage(p.id, dir)}
                    onDelete={() => deletePage(p.id)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          <div className="mt-6">
            <button
              onClick={reset}
              className="text-sm text-muted hover:text-danger"
            >
              Tümünü temizle ve baştan başla
            </button>
          </div>
        </>
      )}

      {loading && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/30">
          <div className="bg-card rounded-xl px-6 py-5 flex items-center gap-3 shadow-lg">
            <Loader2 className="animate-spin text-primary" />
            <span className="text-sm font-medium">PDF yükleniyor…</span>
          </div>
        </div>
      )}
    </div>
  );
}
