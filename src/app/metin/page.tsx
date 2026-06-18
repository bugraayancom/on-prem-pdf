"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  AlertCircle,
  Type,
  RotateCcw,
  Search,
  ArrowUp,
  ArrowDown,
  X,
} from "lucide-react";
import Dropzone from "@/components/Dropzone";
import {
  extractTextItems,
  extractAllText,
  type TextItem,
} from "@/lib/pdf/pdfjs";
import { bakeTextEdits, type TextEdit } from "@/lib/pdf/textedit";
import { downloadBytes } from "@/lib/pdf/ops";
import { pdfErrorMessage } from "@/lib/pdf/errors";

export default function MetinPage() {
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(0);
  const [img, setImg] = useState<string | null>(null);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [items, setItems] = useState<TextItem[]>([]);
  const [loadingPage, setLoadingPage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [color, setColor] = useState("#000000");

  // page -> (itemId -> yeni değer). Sadece değiştirilenler.
  const [edits, setEdits] = useState<Record<number, Record<number, string>>>({});
  // page -> orijinal items (damgalama için pdf koordinatları)
  const itemsByPage = useRef<Record<number, TextItem[]>>({});

  // Arama
  const [query, setQuery] = useState("");
  const [allText, setAllText] = useState<string[][]>([]);
  const [activeMatch, setActiveMatch] = useState(0);

  const norm = (s: string) => s.toLocaleLowerCase("tr-TR");

  // Belge geneli eşleşmeleri hesaplar: { page, id }
  const computeMatches = useCallback(
    (qRaw: string) => {
      const q = norm(qRaw.trim());
      if (!q) return [] as { page: number; id: number }[];
      const res: { page: number; id: number }[] = [];
      allText.forEach((strs, p) =>
        strs.forEach((s, id) => {
          if (norm(s).includes(q)) res.push({ page: p, id });
        }),
      );
      return res;
    },
    [allText],
  );

  const matches = useMemo(
    () => computeMatches(query),
    [computeMatches, query],
  );

  const load = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError(null);
    try {
      const buf = await f.arrayBuffer();
      const { getPdfPageCount } = await import("@/lib/pdf/pdfjs");
      const n = await getPdfPageCount(buf);
      itemsByPage.current = {};
      setEdits({});
      setQuery("");
      setAllText([]);
      setBytes(buf);
      setNumPages(n);
      setPage(0);
      // Arama indeksi (render etmeden tüm sayfaların metni)
      extractAllText(buf)
        .then(setAllText)
        .catch(() => {});
    } catch (e) {
      setError(pdfErrorMessage(e));
    }
  }, []);

  useEffect(() => {
    if (!bytes) return;
    let active = true;
    (async () => {
      setLoadingPage(true);
      try {
        const r = await extractTextItems(bytes, page, 850);
        if (!active) return;
        itemsByPage.current[page] = r.items;
        setImg(r.dataUrl);
        setDims({ w: r.displayWidth, h: r.displayHeight });
        setItems(r.items);
      } catch (e) {
        if (active) setError(pdfErrorMessage(e));
      } finally {
        if (active) setLoadingPage(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [bytes, page]);

  const setEdit = (id: number, value: string) =>
    setEdits((e) => ({ ...e, [page]: { ...(e[page] ?? {}), [id]: value } }));

  const resetEdit = (id: number) =>
    setEdits((e) => {
      const pageEdits = { ...(e[page] ?? {}) };
      delete pageEdits[id];
      return { ...e, [page]: pageEdits };
    });

  const valueOf = (it: TextItem) => edits[page]?.[it.id] ?? it.str;
  const isChanged = (it: TextItem) =>
    edits[page]?.[it.id] !== undefined && edits[page][it.id] !== it.str;

  const changedCount = Object.values(edits).reduce(
    (acc, p) => acc + Object.keys(p).length,
    0,
  );

  const goToMatch = (idx: number) => {
    if (!matches.length) return;
    const i = ((idx % matches.length) + matches.length) % matches.length;
    setActiveMatch(i);
    const m = matches[i];
    if (m.page !== page) setPage(m.page);
  };

  const onSearchChange = (v: string) => {
    setQuery(v);
    setActiveMatch(0);
    const ms = computeMatches(v);
    if (ms.length && ms[0].page !== page) setPage(ms[0].page);
  };

  // Aktif eşleşmeyi görünüme kaydır (sayfa render olduktan sonra)
  useEffect(() => {
    if (loadingPage || !matches.length) return;
    const m = matches[activeMatch];
    if (!m || m.page !== page) return;
    const el = document.getElementById(`mitem-${m.id}`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeMatch, items, loadingPage, page, matches]);

  const save = async () => {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      const editsByPage: Record<number, TextEdit[]> = {};
      for (const [pStr, map] of Object.entries(edits)) {
        const p = Number(pStr);
        const original = itemsByPage.current[p] ?? [];
        const list: TextEdit[] = [];
        for (const [idStr, val] of Object.entries(map)) {
          const it = original.find((x) => x.id === Number(idStr));
          if (!it || val === it.str) continue;
          list.push({ ...it.pdf, str: val });
        }
        if (list.length) editsByPage[p] = list;
      }
      const out = await bakeTextEdits(bytes, editsByPage, color);
      downloadBytes(out, "metni-duzenlenmis.pdf");
    } catch (e) {
      setError(pdfErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!bytes) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="text-2xl font-bold flex items-center gap-2 mb-1">
          <Type className="text-primary" /> Metni Düzenle
        </h1>
        <p className="text-muted text-sm mb-2">
          PDF içindeki mevcut metni doğrudan düzenleyin. Metin parçasına tıklayıp
          değiştirin, kaydedin. İşlem tarayıcınızda yapılır.
        </p>
        <p className="text-xs text-muted mb-6">
          En iyi sonuç beyaz zemin + düz metin belgelerinde alınır. Orijinal yazı
          tipi birebir eşlenmez; karmaşık düzenlerde kayma olabilir.
        </p>
        <Dropzone
          accept="application/pdf,.pdf"
          multiple={false}
          onFiles={load}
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="sticky top-14 z-30 -mx-4 px-4 py-3 bg-background/80 backdrop-blur border-b mb-4 flex flex-wrap items-center gap-3">
        <h1 className="font-semibold flex items-center gap-2">
          <Type size={18} className="text-primary" /> Metni Düzenle
        </h1>
        <label className="flex items-center gap-1.5 text-sm ml-1">
          Renk
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-8 h-8 rounded border bg-card p-0.5"
            title="Düzenlenen metnin rengi"
          />
        </label>

        {/* Arama */}
        <div className="flex items-center gap-1 rounded-lg border bg-card pl-2 pr-1 h-9">
          <Search size={15} className="text-muted shrink-0" />
          <input
            value={query}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter")
                goToMatch(activeMatch + (e.shiftKey ? -1 : 1));
            }}
            placeholder="Kelime ara…"
            className="w-32 sm:w-44 text-sm bg-transparent outline-none"
          />
          {query && (
            <>
              <span className="text-xs text-muted tabular-nums px-1 whitespace-nowrap">
                {matches.length ? `${activeMatch + 1}/${matches.length}` : "0"}
              </span>
              <button
                onClick={() => goToMatch(activeMatch - 1)}
                disabled={!matches.length}
                className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                title="Önceki (Shift+Enter)"
              >
                <ArrowUp size={14} />
              </button>
              <button
                onClick={() => goToMatch(activeMatch + 1)}
                disabled={!matches.length}
                className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                title="Sonraki (Enter)"
              >
                <ArrowDown size={14} />
              </button>
              <button
                onClick={() => onSearchChange("")}
                className="p-1 rounded hover:bg-slate-100"
                title="Temizle"
              >
                <X size={14} />
              </button>
            </>
          )}
        </div>

        <div className="flex-1" />
        <span className="text-xs text-muted hidden sm:block">
          {changedCount > 0 ? `${changedCount} değişiklik` : "Değişiklik yok"}
        </span>
        <button
          onClick={save}
          disabled={busy || changedCount === 0}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover text-sm font-medium disabled:opacity-50"
        >
          {busy ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Download size={16} />
          )}
          Kaydet ve İndir
        </button>
      </div>

      {error && (
        <div className="mb-3 flex items-start gap-2 rounded-lg border bg-red-50 text-red-800 p-3 text-sm">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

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

          {!loadingPage &&
            items.map((it) => {
              const changed = isChanged(it);
              const q = norm(query.trim());
              const isMatch = !!q && norm(it.str).includes(q);
              const isActive =
                isMatch &&
                matches[activeMatch]?.page === page &&
                matches[activeMatch]?.id === it.id;
              const bg = isActive
                ? "rgba(251,146,60,0.5)"
                : isMatch
                  ? "rgba(253,224,71,0.5)"
                  : changed
                    ? "#fffbeb"
                    : "rgba(255,255,255,0.01)";
              return (
                <div
                  key={it.id}
                  id={`mitem-${it.id}`}
                  className="group absolute"
                  style={{
                    left: it.screen.left,
                    top: it.screen.top,
                    height: it.screen.fontSize * 1.25,
                  }}
                >
                  <input
                    value={valueOf(it)}
                    onChange={(e) => setEdit(it.id, e.target.value)}
                    spellCheck={false}
                    style={{
                      width: Math.max(it.screen.width, 24) + 24,
                      height: it.screen.fontSize * 1.25,
                      fontSize: it.screen.fontSize,
                      lineHeight: 1,
                      padding: "0 1px",
                      border: changed
                        ? "1px solid var(--primary)"
                        : isActive
                          ? "1px solid #ea580c"
                          : "1px solid transparent",
                      background: bg,
                      color: changed ? color : "transparent",
                      caretColor: "var(--primary)",
                      outline: "none",
                    }}
                    className="hover:!border-[color:var(--border)] focus:!border-[color:var(--primary)] focus:!bg-white focus:!text-black rounded-sm"
                  />
                  {changed && (
                    <button
                      onClick={() => resetEdit(it.id)}
                      className="absolute -right-5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-muted hover:text-danger"
                      title="Bu değişikliği geri al"
                    >
                      <RotateCcw size={13} />
                    </button>
                  )}
                </div>
              );
            })}
        </div>
      </div>

      <p className="text-center text-xs text-muted mt-4">
        Üstteki arama kutusuyla kelimeyi bulun (Enter: sonraki, Shift+Enter:
        önceki), eşleşmeler sarı ile vurgulanır. Metne tıklayıp düzenleyin;
        kaydederken orijinal metin beyazla kapatılıp yenisi yazılır.
      </p>
    </div>
  );
}
