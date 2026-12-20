import { describe, expect, it } from "vitest";
import { csv, exportLimitError, REPORT_EXPORT_MAX_BYTES, REPORT_EXPORT_MAX_ROWS } from "../src/modules/reports/admin";

describe("exportación administrativa CSV", () => {
  it("genera UTF-8 con BOM, separador Excel, CRLF, comillas y saltos escapados", () => {
    const value = csv([{ key: "name", label: "Nombre" }, { key: "email", label: "Correo" }], [{ name: 'Ana; "A"\nEquipo', email: "ana@example.test" }]);
    expect(value.startsWith("\uFEFF\"Nombre\";\"Correo\"\r\n")).toBe(true);
    expect(value).toContain('"Ana; ""A""\nEquipo";"ana@example.test"\r\n');
  });
  it("antepone apóstrofo a valores interpretables como fórmulas", () => {
    const value = csv([{ key: "formula", label: "Dato" }], [{ formula: "=HYPERLINK(\"https://evil.test\")" }]);
    expect(value).toContain("\"'=HYPERLINK(\"\"https://evil.test\"\")\"");
  });
  it("limita los registros de exportación", () => {
    expect(exportLimitError(REPORT_EXPORT_MAX_ROWS)).toBeNull();
    expect(exportLimitError(REPORT_EXPORT_MAX_ROWS + 1)?.message).toContain("Aplica filtros");
  });
  it("rechaza una salida que supera el límite de bytes", () => {
    expect(() => csv([{ key: "value", label: "Dato" }], [{ value: "x".repeat(REPORT_EXPORT_MAX_BYTES) }])).toThrow("20 MiB");
  });
});
