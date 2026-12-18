/** Parseur CSV minimal (RFC 4180) : guillemets, guillemets échappés, retours à la ligne cités. */
export function parseCsv(text: string): Record<string, string>[] {
  const source = text.replace(/^\uFEFF/, "");
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [",", ";", "\t", "|"].reduce((best, d) =>
    firstLine.split(d).length > firstLine.split(best).length ? d : best
  );

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field !== "" || row.length) rows.push([...row, field]);

  const [header, ...body] = rows.filter((r) => r.some((cell) => cell.trim() !== ""));
  if (!header) return [];
  const keys = header.map((key) => key.trim());
  return body.map((cells) => Object.fromEntries(keys.map((key, index) => [key, cells[index] ?? ""])));
}

/** Convertit le texte d'un flux (CSV ou JSON tableau / `{ items | Items | products | data }`) en lignes brutes. */
export function parseFeedRecords(text: string, isJson: boolean): Record<string, unknown>[] {
  if (!isJson) return parseCsv(text);
  const data: unknown = JSON.parse(text);
  const obj = data && typeof data === "object" ? (data as Record<string, unknown>) : null;
  const list = Array.isArray(data)
    ? data
    : obj?.items ?? obj?.Items ?? obj?.products ?? obj?.data;
  if (!Array.isArray(list)) {
    throw new Error("JSON attendu : un tableau ou { items / Items / products: [...] }.");
  }
  return list.filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null);
}
