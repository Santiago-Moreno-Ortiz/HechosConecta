import { parse } from "csv-parse/sync";
import { AccessError, email, name } from "../auth/policy";

export function parseFile(text: string) {
  if (Buffer.byteLength(text) > 1048576 || /[\x00-\x08\x0e-\x1f]/u.test(text))
    throw new AccessError(400, "Archivo no válido o superior a 1 MB.");
  const separator = text.split(/\r?\n/, 1)[0].includes(";") ? ";" : ",";
  let records: string[][];
  try {
    records = parse(text, {
      bom: true,
      delimiter: separator,
      skip_empty_lines: true,
      relax_column_count: true,
    });
  } catch {
    throw new AccessError(
      400,
      "Revisa las comillas y el separador del archivo.",
    );
  }
  const header = records.shift();
  if (
    header?.length !== 2 ||
    header[0] !== "nombre" ||
    header[1] !== "email" ||
    !records.length ||
    records.length > 500
  )
    throw new AccessError(
      400,
      "Usa la plantilla nombre,email con entre 1 y 500 participantes.",
    );
  const seen = new Set<string>();
  return records.map(([rawName, rawEmail, ...extra], i) => {
    const address = email.safeParse(rawEmail);
    const label = rawName?.trim() || "";
    let error = "";
    if (
      extra.length ||
      !address.success ||
      (label && !name.safeParse(label).success)
    )
      error = "Datos inválidos";
    else if (seen.has(address.data)) error = "Duplicado en el archivo";
    else seen.add(address.data);
    return { row: i + 2, name: label, email: address.data ?? "", error };
  });
}
export function csvLine(fields: string[]) {
  return (
    fields
      .map((value) => {
        const safe = /^[\s\uFEFF]*[=+@\-＝＋－＠]|^[\x00-\x1f]/u.test(value)
          ? "'" + value
          : value;
        return '"' + safe.replaceAll('"', '""') + '"';
      })
      .join(";") + "\r\n"
  );
}
