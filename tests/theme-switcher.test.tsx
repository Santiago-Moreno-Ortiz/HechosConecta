import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Appearance, ThemeSwitcher } from "../src/components/theme/switcher";

it.each([
  ["system", "Sistema"],
  ["light", "Claro"],
  ["dark", "Oscuro"],
] as const)("renderiza el menú cerrado con %s seleccionado en el HTML inicial", (initial, label) => {
  const html = renderToStaticMarkup(
    <Appearance initial={initial} account={false}>
      <ThemeSwitcher />
    </Appearance>,
  );

  expect(html).toContain(`aria-label="Tema de la interfaz: ${label}"`);
  expect(html).toContain('aria-expanded="false"');
  expect(html).toMatch(/role="menu"[^>]* hidden=""/);
  expect(html.match(/role="menuitemradio"/g)).toHaveLength(3);
  expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
  expect(html).toMatch(new RegExp('aria-checked="true"[^>]*>(?:<svg[\\s\\S]*?<\\/svg>)?' + label));
});
