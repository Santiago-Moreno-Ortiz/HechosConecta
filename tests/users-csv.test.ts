import { it, expect } from "vitest";
import { parseFile, csvLine } from "../src/modules/users/csv";
it.each([",", ";"])("CSV con BOM, comillas, saltos y separador %s", (s) => {
  const rows = parseFile(
    "\uFEFFnombre" +
      s +
      'email\r\n"A""B\nC' +
      s +
      'D"' +
      s +
      "  UNO@example.test \r\n" +
      s +
      "uno@example.test",
  );
  expect(rows[0]).toMatchObject({
    row: 2,
    name: 'A"B\nC' + s + "D",
    email: "uno@example.test",
    error: "",
  });
  expect(rows[1].error).toBe("Duplicado en el archivo");
});
it.each([
  "MZ\0",
  "nombre,email,role\nx,x@y.es,admin",
  'nombre,email\n"sin cierre',
  "nombre,email\n" + ",a@b.es\n".repeat(501),
  "x".repeat(1048577),
])("rechaza archivo inválido %#", (text) =>
  expect(() => parseFile(text)).toThrow(),
);
it.each(["=1", "+1", "-1", "@1", "  =1", "\ttexto", "\rtexto"])(
  "exportación como texto %#",
  (v) => expect(csvLine([v])).toMatch(/^"'/),
);
