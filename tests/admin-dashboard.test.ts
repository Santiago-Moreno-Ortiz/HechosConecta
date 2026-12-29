import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AdminLoading from "../src/app/admin/loading";
import AdminError from "../src/app/admin/error";
import { formatStorageBytes } from "../src/modules/admin/dashboard";

describe("formato de almacenamiento del panel administrativo", () => {
  it.each([[0, "0 B"], [100, "100 B"], [1024, "1 KB"], [1_048_576, "1 MB"], [1_610_612_736, "1,5 GB"]])(
    "formatea %i bytes con unidades legibles",
    (bytes, expected) => expect(formatStorageBytes(bytes)).toBe(expected),
  );
});


describe("estados del panel administrativo", () => {
  it("anuncia la carga con un estado accesible", () => {
    const html = renderToStaticMarkup(createElement(AdminLoading));
    expect(html).toContain('role="status"');
    expect(html).toContain("Consultando indicadores administrativos");
  });
  it("muestra un error genérico sin exponer detalles de la consulta", () => {
    const html = renderToStaticMarkup(createElement(AdminError, { error: new Error("detalle privado SQL"), reset: () => {} }));
    expect(html).toContain('role="alert"');
    expect(html).toContain("No se pudieron consultar los indicadores");
    expect(html).toContain("Reintentar");
    expect(html).not.toContain("detalle privado SQL");
  });
});
