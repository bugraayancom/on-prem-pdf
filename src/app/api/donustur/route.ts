import { NextRequest, NextResponse } from "next/server";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { writeFile, readFile, mkdtemp, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";

const execAsync = promisify(exec);

// LibreOffice (soffice) yolu. Windows kurum sunucusunda PATH'e ekleyin veya
// SOFFICE_PATH ortam değişkeniyle tam yolu verin.
// Örn: C:\Program Files\LibreOffice\program\soffice.exe
function sofficeCmd(): string {
  return process.env.SOFFICE_PATH || "soffice";
}

const ALLOWED = [".docx", ".doc", ".xlsx", ".xls", ".pptx", ".ppt", ".odt", ".ods", ".rtf", ".txt"];

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Dosya bulunamadı." }, { status: 400 });
  }

  const ext = "." + (file.name.split(".").pop() || "").toLowerCase();
  if (!ALLOWED.includes(ext)) {
    return NextResponse.json(
      { error: `Desteklenmeyen tür: ${ext}` },
      { status: 400 },
    );
  }

  const dir = await mkdtemp(join(tmpdir(), "pdf-conv-"));
  const inputPath = join(dir, `${randomUUID()}${ext}`);

  try {
    await writeFile(inputPath, Buffer.from(await file.arrayBuffer()));

    // Her istek için ayrı LibreOffice kullanıcı profili. Aksi halde eşzamanlı
    // dönüştürmeler tek profil kilidi nedeniyle çakışır/başarısız olur.
    const profileUrl = pathToFileURL(join(dir, "profile")).href;
    const cmd = `"${sofficeCmd()}" --headless -env:UserInstallation=${profileUrl} --convert-to pdf --outdir "${dir}" "${inputPath}"`;
    await execAsync(cmd, { timeout: 120000 });

    const produced = (await readdir(dir)).find((f) => f.endsWith(".pdf"));
    if (!produced) throw new Error("PDF üretilemedi.");

    const pdf = await readFile(join(dir, produced));
    const outName = file.name.replace(/\.[^.]+$/, "") + ".pdf";

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(outName)}"`,
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const notFound =
      /not found|ENOENT|is not recognized|No such file|command not found/i.test(
        msg,
      );
    return NextResponse.json(
      {
        error: notFound
          ? "LibreOffice (soffice) bulunamadı. Sunucuya LibreOffice kurun veya SOFFICE_PATH ortam değişkenini ayarlayın."
          : `Dönüştürme hatası: ${msg}`,
      },
      { status: notFound ? 503 : 500 },
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
