"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { RotateCw, RotateCcw, Trash2, GripVertical } from "lucide-react";
import type { PageItem } from "@/lib/pdf/ops";

type Props = {
  page: PageItem;
  index: number;
  selected: boolean;
  onToggle: () => void;
  onRotate: (dir: 1 | -1) => void;
  onDelete: () => void;
};

export default function SortablePage({
  page,
  index,
  selected,
  onToggle,
  onRotate,
  onDelete,
}: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: page.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative rounded-lg border bg-card p-2 ${
        selected ? "ring-2 ring-primary border-primary" : ""
      }`}
    >
      <div className="flex items-center justify-between mb-1.5">
        <label className="flex items-center gap-1.5 text-xs text-muted cursor-pointer">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggle}
            className="accent-[var(--primary)]"
          />
          {index + 1}
        </label>
        <button
          {...attributes}
          {...listeners}
          className="text-muted hover:text-foreground cursor-grab active:cursor-grabbing touch-none"
          aria-label="Sürükle"
        >
          <GripVertical size={16} />
        </button>
      </div>

      <div className="aspect-[3/4] grid place-items-center overflow-hidden rounded bg-slate-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={page.thumbnail}
          alt={`Sayfa ${index + 1}`}
          style={{ transform: `rotate(${page.rotation}deg)` }}
          className="max-h-full max-w-full object-contain transition-transform"
        />
      </div>

      <div className="mt-1.5 flex items-center justify-center gap-1">
        <button
          onClick={() => onRotate(-1)}
          className="p-1.5 rounded hover:bg-slate-100 text-muted hover:text-foreground"
          title="Sola döndür"
        >
          <RotateCcw size={15} />
        </button>
        <button
          onClick={() => onRotate(1)}
          className="p-1.5 rounded hover:bg-slate-100 text-muted hover:text-foreground"
          title="Sağa döndür"
        >
          <RotateCw size={15} />
        </button>
        <button
          onClick={onDelete}
          className="p-1.5 rounded hover:bg-red-50 text-muted hover:text-danger"
          title="Sayfayı sil"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
}
