import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PrivacyLoading from "../src/app/cuenta/privacidad/loading";
import PrivacyError from "../src/app/cuenta/privacidad/error";

describe("estados del portal de privacidad", () => {
  it("anuncia la carga", () => {
    const html = renderToStaticMarkup(createElement(PrivacyLoading));
    expect(html).toContain('role="status"');
    expect(html).toContain("Cargando información de privacidad");
  });
  it("muestra un error genérico sin detalles internos", () => {
    const html = renderToStaticMarkup(createElement(PrivacyError, { error: new Error("detalle privado"), reset: () => {} }));
    expect(html).toContain('role="alert"');
    expect(html).toContain("No se pudo cargar la información de privacidad");
    expect(html).not.toContain("detalle privado");
  });
});
