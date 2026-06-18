import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import "./globals.css";

export const metadata: Metadata = {
  title: "PDF Düzenleyici — Kurumsal",
  description:
    "Kurum içi PDF düzenleme aracı. Belgeler tarayıcınızda işlenir, ağ dışına çıkmaz.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="bg-card border-b sticky top-0 z-40">
          <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <span className="grid place-items-center w-8 h-8 rounded-md bg-primary text-primary-foreground">
                <FileText size={18} />
              </span>
              <span>PDF Düzenleyici</span>
            </Link>
            <span className="text-xs text-muted hidden sm:flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-success inline-block" />
              Belgeler tarayıcıda işlenir — ağ dışına çıkmaz
            </span>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t bg-card">
          <div className="mx-auto max-w-6xl px-4 h-12 flex items-center text-xs text-muted">
            Kurum içi kullanım — PDF Düzenleyici
          </div>
        </footer>
      </body>
    </html>
  );
}
