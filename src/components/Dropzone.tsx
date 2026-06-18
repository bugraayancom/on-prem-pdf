"use client";

import { useCallback, useRef, useState } from "react";
import { UploadCloud } from "lucide-react";

type Props = {
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  label: string;
  hint?: string;
};

export default function Dropzone({
  accept,
  multiple = true,
  onFiles,
  label,
  hint,
}: Props) {
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handle = useCallback(
    (list: FileList | null) => {
      if (!list) return;
      const files = Array.from(list);
      if (files.length) onFiles(files);
    },
    [onFiles],
  );

  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        handle(e.dataTransfer.files);
      }}
      className={`rounded-xl border-2 border-dashed p-10 text-center cursor-pointer transition ${
        over ? "border-primary bg-primary/5" : "bg-card hover:border-primary/60"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(e) => handle(e.target.files)}
      />
      <UploadCloud className="mx-auto text-primary" size={36} />
      <p className="mt-3 font-medium">{label}</p>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}
