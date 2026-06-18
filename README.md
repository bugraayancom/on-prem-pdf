# PDF Düzenleyici — Kurumsal

Kurum içi (on-premise) PDF düzenleme web uygulaması. Personel, tarayıcıdan
erişerek PDF dosyalarını düzenler. **Sayfa işlemleri, açıklama/imza, form ve OCR
tamamen tarayıcıda çalışır; bu belgeler sunucuya veya internete gönderilmez.**
Yalnızca Office→PDF dönüştürme sunucuda (kurum ağında) yapılır.

## Özellikler

| Araç | Sayfa | Durum | Çalışma yeri |
|------|-------|-------|--------------|
| Sayfa düzenle (birleştir / böl / sırala / döndür / sil) | `/duzenle` | ✅ | Tarayıcı |
| Metni düzenle (mevcut PDF metnini değiştir) | `/metin` | ✅ | Tarayıcı |
| Açıklama & İmza (metin, vurgu, el imzası) | `/isaretle` | ✅ | Tarayıcı |
| Form doldurma (AcroForm) | `/form` | ✅ | Tarayıcı |
| PDF sıkıştır | `/sikistir` | ✅ | Tarayıcı |
| Filigran & sayfa numarası | `/filigran` | ✅ | Tarayıcı |
| Metne çevir (OCR — Türkçe + İngilizce) | `/ocr` | ✅ | Tarayıcı |
| Resimden PDF (JPG/PNG → PDF) | `/resimden-pdf` | ✅ | Tarayıcı |
| Office (Word/Excel/PowerPoint) → PDF | `/donustur` | ✅ | Sunucu (LibreOffice) |

> **Not:** Tüm yükleme akışları bozuk/parola korumalı/yanlış tür dosyalara karşı
> kullanıcıya anlaşılır hata mesajı gösterir. PDF sıkıştırma sayfaları görsele
> çevirir (metin seçilebilirliği kaybolur), taranmış/büyük belgelerde idealdir.

## Teknoloji

- **Next.js 16** (App Router, standalone çıktı) — tek sunucudan dağıtım
- **pdf-lib** + **@pdf-lib/fontkit** — PDF oluşturma/düzenleme, Türkçe font gömme
- **pdf.js** — sayfa önizleme/render (tarayıcıda)
- **tesseract.js** — OCR (tarayıcıda)
- **dnd-kit** — sürükle-bırak sayfa sıralama
- **LibreOffice** — Office→PDF dönüştürme (yalnızca sunucu)

> **Türkçe karakter notu:** PDF'e metin yazan işlemler (açıklama, form) ğ, ş, İ,
> ı gibi karakterleri doğru göstermek için `public/fonts/DejaVuSans.ttf` fontunu
> gömer. Bu dosyanın dağıtımda bulunması gerekir.

## Geliştirme

```bash
npm install
npm run dev        # http://localhost:3000
```

## Kurum sunucusuna dağıtım (on-premise)

Uygulama `output: "standalone"` ile derlenir; internet bağımlılığı yoktur.

```bash
npm run build
```

Derleme sonrası sunucuya kopyalanacaklar:

- `.next/standalone/`  (bağımsız sunucu — `server.js` içerir)
- `.next/static/`  → `.next/standalone/.next/static/` altına
- `public/`  → `.next/standalone/public/` altına (font ve worker dosyaları için gerekli)

Sunucuda çalıştırma (Windows / Linux, Node.js 18+):

```bash
node .next/standalone/server.js
```

Varsayılan port 3000. Değiştirmek için: `PORT=8080 node server.js`

### Windows servis olarak (öneri)

Kalıcı çalışması için [NSSM](https://nssm.cc/) veya `pm2` ile servis yapın:

```bash
npm i -g pm2
pm2 start .next/standalone/server.js --name pdf-duzenleyici
pm2 save
```

Ardından kurum DNS'inde `pdf.kurumadi.local` gibi bir kayıt açıp tüm personelin
tarayıcıdan erişmesi sağlanır. Güncelleme tek noktadan yapılır.

### Office→PDF için LibreOffice

`/donustur` özelliği sunucuda LibreOffice gerektirir:

1. Sunucuya [LibreOffice](https://www.libreoffice.org/download/download/) kurun.
2. `soffice` PATH'te değilse `SOFFICE_PATH` ortam değişkenini ayarlayın:
   - Windows: `C:\Program Files\LibreOffice\program\soffice.exe`
   - Linux: `/usr/bin/soffice`

LibreOffice kurulu değilse uygulama çalışır; yalnızca bu özellik kullanıcıya
"LibreOffice bulunamadı" uyarısı verir.

### Tam çevrimdışı OCR

OCR dil modelleri varsayılan olarak CDN'den indirilir. İnternet erişimi olmayan
bir ağ için `tur.traineddata` / `eng.traineddata` dosyaları kurum sunucusunda
barındırılıp `createWorker` çağrısına `langPath` verilerek yönlendirilmelidir
(`src/app/ocr/page.tsx`).

## Mimari notu

Sayfa düzenleme, açıklama/imza, form ve OCR işlemleri **kullanıcının
tarayıcısında** çalışır — PDF dosyası sunucuya hiç gitmez. Bu, kurumsal belge
gizliliği için en güvenli yaklaşımdır. Sunucu yalnızca uygulamayı (HTML/JS) sunar
ve istisnai olarak Office→PDF dönüştürmeyi yapar.
