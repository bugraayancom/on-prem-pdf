"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import {
  MousePointer2,
  Type,
  Highlighter,
  PenLine,
  ChevronLeft,
  ChevronRight,
  Download,
  Trash2,
  Loader2,
  AlertCircle,
} from "lucide-react";
import Dropzone from "@/components/Dropzone";
import { renderPageImage } from "@/lib/pdf/pdfjs";
import {
  bakeAnnotations,
  type Anno,
  type PageGeometry,
} from "@/lib/pdf/annotate";
import { downloadBytes } from "@/lib/pdf/ops";
import { pdfErrorMessage } from "@/lib/pdf/errors";

type Tool = "select" | "text" | "highlight" | "sign";
let aid = 0;
const uid = () => `a-${Date.now()}-${aid++}`;

export default function IsaretlePage() {
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(0);
  const [img, setImg] = useState<string | null>(null);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const geo = useRef<PageGeometry>({});
  const [annos, setAnnos] = useState<Anno[]>([]);
  const [tool, setTool] = useState<Tool>("select");
  const [color, setColor] = useState("#dc2626");
  const [size, setSize] = useState(18);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingPage, setLoadingPage] = useState(false);
  const [tempStroke, setTempStroke] = useState<{ x: number; y: number }[] | null>(
    null,
  );
  const [tempRect, setTempRect] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);

  const overlayRef = useRef<HTMLDivElement>(null);
  const drawing = useRef<{ x: number; y: number }[] | null>(null);
  const dragState = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const loadFile = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError(null);
    try {
      const buf = await f.arrayBuffer();
      const { getPdfPageCount } = await import("@/lib/pdf/pdfjs");
      const n = await getPdfPageCount(buf);
      geo.current = {};
      setBytes(buf);
      setNumPages(n);
      setPage(0);
      setAnnos([]);
    } catch (e) {
      setError(pdfErrorMessage(e));
    }
  }, []);

  // Sayfa değişince render et
  useEffect(() => {
    if (!bytes) return;
    let active = true;
    (async () => {
      setLoadingPage(true);
      const r = await renderPageImage(bytes, page, 850);
      if (!active) return;
      geo.current[page] = {
        displayWidth: r.displayWidth,
        displayHeight: r.displayHeight,
        pdfWidth: r.pdfWidth,
        pdfHeight: r.pdfHeight,
      };
      setImg(r.dataUrl);
      setDims({ w: r.displayWidth, h: r.displayHeight });
      setLoadingPage(false);
    })();
    return () => {
      active = false;
    };
  }, [bytes, page]);

  const relPos = (e: React.PointerEvent | React.MouseEvent) => {
    const rect = overlayRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const pageAnnos = annos.filter((a) => a.page === page);

  // --- Pointer olayları (overlay üstünde) ---
  const onPointerDown = (e: React.PointerEvent) => {
    if (tool === "select") return;
    const { x, y } = relPos(e);

    if (tool === "text") {
      const text = prompt("Metin girin:");
      if (text)
        setAnnos((a) => [
          ...a,
          { id: uid(), page, type: "text", x, y, text, size, color },
        ]);
      return;
    }
    if (tool === "sign") {
      (e.target as Element).setPointerCapture(e.pointerId);
      drawing.current = [{ x, y }];
    }
    if (tool === "highlight") {
      (e.target as Element).setPointerCapture(e.pointerId);
      drawing.current = [{ x, y }];
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const { x, y } = relPos(e);
    if (tool === "sign") {
      drawing.current.push({ x, y });
      setTempStroke([...drawing.current]);
    }
    if (tool === "highlight") {
      const s = drawing.current[0];
      setTempRect({
        x: Math.min(s.x, x),
        y: Math.min(s.y, y),
        w: Math.abs(x - s.x),
        h: Math.abs(y - s.y),
      });
    }
  };

  const onPointerUp = () => {
    if (!drawing.current) return;
    if (tool === "sign" && drawing.current.length > 1) {
      const stroke = drawing.current;
      // Her çizim hareketi (stroke) ayrı bir imza açıklaması olarak saklanır.
      setAnnos((a) => [
        ...a,
        { id: uid(), page, type: "sign", paths: [stroke], color, width: 2.5 },
      ]);
    }
    if (tool === "highlight" && tempRect && tempRect.w > 4 && tempRect.h > 4) {
      const r = tempRect;
      setAnnos((a) => [
        ...a,
        { id: uid(), page, type: "highlight", ...r, color: "#fde047" },
      ]);
    }
    drawing.current = null;
    setTempStroke(null);
    setTempRect(null);
  };

  // Metin/vurgu taşıma (select aracı)
  const startDrag = (e: React.PointerEvent, id: string) => {
    if (tool !== "select") return;
    e.stopPropagation();
    const { x, y } = relPos(e);
    const a = annos.find((z) => z.id === id)!;
    const ax = a.type === "text" || a.type === "highlight" ? a.x : 0;
    const ay = a.type === "text" || a.type === "highlight" ? a.y : 0;
    dragState.current = { id, dx: x - ax, dy: y - ay };
    (e.target as Element).setPointerCapture(e.pointerId);
  };
  const onDragMove = (e: React.PointerEvent) => {
    if (!dragState.current) return;
    const { x, y } = relPos(e);
    const { id, dx, dy } = dragState.current;
    setAnnos((arr) =>
      arr.map((a) =>
        a.id === id && (a.type === "text" || a.type === "highlight")
          ? { ...a, x: x - dx, y: y - dy }
          : a,
      ),
    );
  };
  const endDrag = () => (dragState.current = null);

  const removeAnno = (id: string) =>
    setAnnos((a) => a.filter((z) => z.id !== id));

  const editText = (id: string) => {
    const a = annos.find((z) => z.id === id);
    if (a?.type !== "text") return;
    const t = prompt("Metni düzenleyin:", a.text);
    if (t !== null)
      setAnnos((arr) =>
        arr.map((x) => (x.id === id && x.type === "text" ? { ...x, text: t } : x)),
      );
  };

  const save = async () => {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      const out = await bakeAnnotations(bytes, annos, geo.current);
      downloadBytes(out, "isaretli.pdf");
    } catch (e) {
      setError(pdfErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!bytes) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="text-2xl font-bold mb-1">Açıklama & İmza</h1>
        <p className="text-muted text-sm mb-6">
          PDF üzerine metin, vurgulama ve el imzası ekleyin. Tüm işlemler
          tarayıcınızda yapılır.
        </p>
        <Dropzone
          accept="application/pdf,.pdf"
          multiple={false}
          onFiles={loadFile}
          label="PDF yükleyin"
          hint="Tek dosya"
        />
        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border bg-red-50 text-red-800 p-3 text-sm">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>
    );
  }

  const tools: { id: Tool; icon: React.ReactNode; label: string }[] = [
    { id: "select", icon: <MousePointer2 size={16} />, label: "Seç / Taşı" },
    { id: "text", icon: <Type size={16} />, label: "Metin" },
    { id: "highlight", icon: <Highlighter size={16} />, label: "Vurgu" },
    { id: "sign", icon: <PenLine size={16} />, label: "İmza / Çizim" },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      {/* Araç çubuğu */}
      <div className="sticky top-14 z-30 -mx-4 px-4 py-3 bg-background/80 backdrop-blur border-b mb-4 flex flex-wrap items-center gap-2">
        {tools.map((t) => (
          <button
            key={t.id}
            onClick={() => setTool(t.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm font-medium ${
              tool === t.id
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card hover:border-primary"
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}

        <label className="flex items-center gap-1.5 text-sm ml-1">
          Renk
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-8 h-8 rounded border bg-card p-0.5"
          />
        </label>
        {tool === "text" && (
          <label className="flex items-center gap-1.5 text-sm">
            Boyut
            <input
              type="number"
              min={8}
              max={72}
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              className="w-16 px-2 py-1.5 rounded border bg-card"
            />
          </label>
        )}

        <div className="flex-1" />

        <button
          onClick={save}
          disabled={busy}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover text-sm font-medium disabled:opacity-60"
        >
          {busy ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Download size={16} />
          )}
          İndir
        </button>
      </div>

      {error && (
        <div className="mb-3 flex items-start gap-2 rounded-lg border bg-red-50 text-red-800 p-3 text-sm">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Sayfa gezinme */}
      <div className="flex items-center justify-center gap-3 mb-3 text-sm">
        <button
          onClick={() => setPage((p) => Math.max(0, p - 1))}
          disabled={page === 0}
          className="p-1.5 rounded border bg-card disabled:opacity-40"
        >
          <ChevronLeft size={16} />
        </button>
        <span>
          Sayfa {page + 1} / {numPages}
        </span>
        <button
          onClick={() => setPage((p) => Math.min(numPages - 1, p + 1))}
          disabled={page === numPages - 1}
          className="p-1.5 rounded border bg-card disabled:opacity-40"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Sayfa + overlay */}
      <div className="flex justify-center">
        <div
          className="relative shadow-lg bg-white"
          style={{ width: dims.w, height: dims.h }}
        >
          {img && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={img} alt={`Sayfa ${page + 1}`} className="block" />
          )}
          {loadingPage && (
            <div className="absolute inset-0 grid place-items-center bg-white/60">
              <Loader2 className="animate-spin text-primary" />
            </div>
          )}

          <div
            ref={overlayRef}
            className="absolute inset-0"
            style={{
              cursor:
                tool === "text"
                  ? "text"
                  : tool === "select"
                    ? "default"
                    : "crosshair",
              touchAction: "none",
            }}
            onPointerDown={onPointerDown}
            onPointerMove={(e) => {
              onPointerMove(e);
              onDragMove(e);
            }}
            onPointerUp={() => {
              onPointerUp();
              endDrag();
            }}
          >
            {/* mevcut açıklamalar */}
            {pageAnnos.map((a) => {
              if (a.type === "text")
                return (
                  <div
                    key={a.id}
                    onPointerDown={(e) => startDrag(e, a.id)}
                    onDoubleClick={() => editText(a.id)}
                    className="absolute group select-none"
                    style={{
                      left: a.x,
                      top: a.y,
                      color: a.color,
                      fontSize: a.size,
                      lineHeight: 1,
                      cursor: tool === "select" ? "move" : "default",
                      whiteSpace: "pre",
                    }}
                  >
                    {a.text}
                    <button
                      onClick={() => removeAnno(a.id)}
                      className="absolute -top-2 -right-4 opacity-0 group-hover:opacity-100 text-danger bg-white rounded-full"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              if (a.type === "highlight")
                return (
                  <div
                    key={a.id}
                    onPointerDown={(e) => startDrag(e, a.id)}
                    className="absolute group"
                    style={{
                      left: a.x,
                      top: a.y,
                      width: a.w,
                      height: a.h,
                      background: a.color,
                      opacity: 0.4,
                      cursor: tool === "select" ? "move" : "default",
                    }}
                  >
                    <button
                      onClick={() => removeAnno(a.id)}
                      className="absolute -top-2 -right-2 opacity-0 group-hover:opacity-100 text-danger bg-white rounded-full"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              return null;
            })}

            {/* imza/çizim katmanı (SVG) */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              {pageAnnos
                .filter((a) => a.type === "sign")
                .map((a) =>
                  a.type === "sign"
                    ? a.paths.map((stroke, i) => (
                        <polyline
                          key={a.id + i}
                          points={stroke.map((p) => `${p.x},${p.y}`).join(" ")}
                          fill="none"
                          stroke={a.color}
                          strokeWidth={a.width}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      ))
                    : null,
                )}
              {tempStroke && (
                <polyline
                  points={tempStroke.map((p) => `${p.x},${p.y}`).join(" ")}
                  fill="none"
                  stroke={color}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
              )}
              {tempRect && (
                <rect
                  x={tempRect.x}
                  y={tempRect.y}
                  width={tempRect.w}
                  height={tempRect.h}
                  fill="#fde047"
                  fillOpacity={0.4}
                />
              )}
            </svg>
          </div>
        </div>
      </div>

      <p className="text-center text-xs text-muted mt-4">
        İpucu: &quot;İmza / Çizim&quot; ile fareyle (veya dokunarak) imzanızı
        çizin. &quot;Seç / Taşı&quot; ile metin ve vurguları taşıyın; metne çift
        tıklayarak düzenleyebilirsiniz.
      </p>
    </div>
  );
}
