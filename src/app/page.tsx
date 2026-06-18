import Link from "next/link";
import {
  Layers,
  Scissors,
  ArrowUpDown,
  ScanText,
  Image as ImageIcon,
  PenLine,
  FileSignature,
  FileType,
  Minimize2,
  Stamp,
  Type,
} from "lucide-react";

type Tool = {
  href: string;
  title: string;
  desc: string;
  icon: React.ReactNode;
  ready: boolean;
};

const tools: Tool[] = [
  {
    href: "/duzenle",
    title: "Sayfa Düzenle",
    desc: "Birleştir, böl, sırala, döndür, sil. Birden çok PDF'i tek belgede topla.",
    icon: <ArrowUpDown />,
    ready: true,
  },
  {
    href: "/duzenle",
    title: "PDF Birleştir",
    desc: "Birden fazla PDF dosyasını tek bir belgede birleştir.",
    icon: <Layers />,
    ready: true,
  },
  {
    href: "/duzenle",
    title: "PDF Böl / Ayır",
    desc: "Belirli sayfaları çıkar veya belgeyi parçalara ayır.",
    icon: <Scissors />,
    ready: true,
  },
  {
    href: "/sikistir",
    title: "PDF Sıkıştır",
    desc: "Dosya boyutunu küçült — e-posta ekleri ve arşivleme için ideal.",
    icon: <Minimize2 />,
    ready: true,
  },
  {
    href: "/filigran",
    title: "Filigran & Sayfa No",
    desc: "Her sayfaya filigran (GİZLİ vb.) ve sayfa numarası ekle.",
    icon: <Stamp />,
    ready: true,
  },
  {
    href: "/ocr",
    title: "Metne Çevir (OCR)",
    desc: "Taranmış belgelerdeki yazıyı seçilebilir/aranabilir metne dönüştür.",
    icon: <ScanText />,
    ready: true,
  },
  {
    href: "/resimden-pdf",
    title: "Resimden PDF",
    desc: "JPG / PNG görselleri tek bir PDF belgesine dönüştür.",
    icon: <ImageIcon />,
    ready: true,
  },
  {
    href: "/metin",
    title: "Metni Düzenle",
    desc: "PDF içindeki mevcut metni doğrudan düzenle ve kaydet.",
    icon: <Type />,
    ready: true,
  },
  {
    href: "/isaretle",
    title: "Açıklama & İmza",
    desc: "Metin kutusu, vurgulama ve el imzası ekle. Sürükleyerek konumlandır.",
    icon: <PenLine />,
    ready: true,
  },
  {
    href: "/form",
    title: "Form Doldurma",
    desc: "Doldurulabilir PDF formlarını aç, alanları doldur, kilitle.",
    icon: <FileSignature />,
    ready: true,
  },
  {
    href: "/donustur",
    title: "Office Dönüştürme",
    desc: "Word / Excel / PowerPoint → PDF dönüştürme (sunucu tarafı).",
    icon: <FileType />,
    ready: true,
  },
];

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <section className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight">PDF Düzenleyici</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Kurum içi PDF düzenleme aracı. Sayfa işlemleri tamamen tarayıcınızda
          çalışır — belgeleriniz sunucuya veya internete gönderilmez.
        </p>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {tools.map((t, i) => {
          const card = (
            <div
              className={`group h-full rounded-xl border bg-card p-5 transition ${
                t.ready
                  ? "hover:border-primary hover:shadow-sm cursor-pointer"
                  : "opacity-60"
              }`}
            >
              <div className="flex items-start justify-between">
                <span className="grid place-items-center w-11 h-11 rounded-lg bg-primary/10 text-primary [&_svg]:w-5 [&_svg]:h-5">
                  {t.icon}
                </span>
                {!t.ready && (
                  <span className="text-[10px] font-medium uppercase tracking-wide text-muted border rounded-full px-2 py-0.5">
                    Yakında
                  </span>
                )}
              </div>
              <h2 className="mt-4 font-semibold">{t.title}</h2>
              <p className="mt-1 text-sm text-muted leading-relaxed">{t.desc}</p>
            </div>
          );
          return t.ready ? (
            <Link key={i} href={t.href}>
              {card}
            </Link>
          ) : (
            <div key={i}>{card}</div>
          );
        })}
      </section>
    </div>
  );
}
