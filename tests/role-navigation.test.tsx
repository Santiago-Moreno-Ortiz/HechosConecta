import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Workspace } from "../src/components/layouts/workspace";
import { Appearance } from "../src/components/theme/switcher";

vi.mock("../src/components/institutional-identity", () => ({ BrandName: ({ name }: { name: string }) => <span>{name}</span> }));
vi.mock("next/navigation", () => ({ usePathname: () => "/admin" }));

function render(admin: boolean) {
  return renderToStaticMarkup(<Appearance initial="system" account><Workspace name="Cuenta ficticia" platform="Hechos" admin={admin}><p>Contenido</p></Workspace></Appearance>);
}

describe("navegación por rol", () => {
  it("muestra gestión en escritorio y móvil sin enlaces personales para ADMIN", () => {
    const html = render(true);
    expect(html.match(/aria-label="Secciones administrativas"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Navegación administrativa"');
    expect(html).toContain('href="/admin/formacion"');
    expect(html).toContain('href="/cuenta/privacidad"');
    for (const path of ["/inicio", "/formacion", "/empleo", "/historial"]) expect(html).not.toContain(`href="${path}"`);
    expect(html).toContain('aria-label="Abrir navegación"');
    expect(html).toContain('aria-label="Cerrar navegación"');
  });
  it("muestra el portal en escritorio y móvil sin enlaces administrativos para USER", () => {
    const html = render(false);
    expect(html.match(/aria-label="Secciones del participante"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Navegación del participante"');
    for (const path of ["/inicio", "/formacion", "/empleo", "/historial"]) expect(html).toContain(`href="${path}"`);
    expect(html).not.toContain('href="/admin');
  });
});
