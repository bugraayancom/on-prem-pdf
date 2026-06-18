"use client";

import {
  PDFDocument,
  PDFTextField,
  PDFCheckBox,
  PDFDropdown,
  PDFRadioGroup,
  PDFOptionList,
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { loadTurkishFont } from "./font";

export type FormField =
  | { name: string; kind: "text"; value: string }
  | { name: string; kind: "checkbox"; value: boolean }
  | { name: string; kind: "dropdown"; value: string; options: string[] }
  | { name: string; kind: "radio"; value: string; options: string[] };

/** PDF içindeki doldurulabilir form alanlarını okur. */
export async function readForm(bytes: ArrayBuffer): Promise<FormField[]> {
  const doc = await PDFDocument.load(bytes.slice(0));
  const form = doc.getForm();
  const out: FormField[] = [];

  for (const f of form.getFields()) {
    const name = f.getName();
    if (f instanceof PDFTextField) {
      out.push({ name, kind: "text", value: f.getText() ?? "" });
    } else if (f instanceof PDFCheckBox) {
      out.push({ name, kind: "checkbox", value: f.isChecked() });
    } else if (f instanceof PDFDropdown || f instanceof PDFOptionList) {
      out.push({
        name,
        kind: "dropdown",
        value: f.getSelected()[0] ?? "",
        options: f.getOptions(),
      });
    } else if (f instanceof PDFRadioGroup) {
      out.push({
        name,
        kind: "radio",
        value: f.getSelected() ?? "",
        options: f.getOptions(),
      });
    }
  }
  return out;
}

/** Form alanlarını verilen değerlerle doldurur; flatten=true ise düzenlenemez yapar. */
export async function fillForm(
  bytes: ArrayBuffer,
  values: FormField[],
  flatten: boolean,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes.slice(0));
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await loadTurkishFont());
  const form = doc.getForm();

  for (const v of values) {
    try {
      if (v.kind === "text") {
        form.getTextField(v.name).setText(v.value);
      } else if (v.kind === "checkbox") {
        const cb = form.getCheckBox(v.name);
        if (v.value) cb.check();
        else cb.uncheck();
      } else if (v.kind === "dropdown") {
        if (v.value) form.getDropdown(v.name).select(v.value);
      } else if (v.kind === "radio") {
        if (v.value) form.getRadioGroup(v.name).select(v.value);
      }
    } catch {
      // Alan tipi beklenenden farklıysa atla
    }
  }

  // Türkçe karakterlerin doğru görünmesi için alan görünümlerini gömülü fontla güncelle.
  form.updateFieldAppearances(font);
  if (flatten) form.flatten();
  return doc.save();
}
