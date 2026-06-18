"use client";

/** PDF yükleme/işleme hatalarını kullanıcıya anlaşılır Türkçe mesaja çevirir. */
export function pdfErrorMessage(e: unknown): string {
  const name = (e as { name?: string })?.name ?? "";
  const msg = e instanceof Error ? e.message : String(e);

  if (name === "PasswordException" || /password/i.test(msg)) {
    return "Bu PDF parola korumalı. Önce parolayı kaldırıp tekrar deneyin.";
  }
  if (name === "InvalidPDFException" || /invalid pdf|not a pdf|no pdf header/i.test(msg)) {
    return "Dosya geçerli bir PDF değil ya da bozuk görünüyor.";
  }
  if (/encrypt/i.test(msg)) {
    return "Bu PDF şifreli olduğu için işlenemiyor.";
  }
  return `Dosya işlenemedi: ${msg}`;
}
