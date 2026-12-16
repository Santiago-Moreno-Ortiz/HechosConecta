import { expect, it } from "vitest";
import { email, password } from "../src/modules/auth/policy";

it("normaliza el correo y acepta frases largas", () => {
  expect(email.parse("  PRUEBA@example.test ")).toBe("prueba@example.test");
  expect(password.safeParse("Una frase extensa para el gestor con más de sesenta y cuatro caracteres distintos.").success).toBe(true);
});
it.each(["", "password123456", "contraseña123456", "a".repeat(64), "123412341234", " ".repeat(20), "z".repeat(129)])("descarta una clave débil o inválida %#", value => {
  expect(password.safeParse(value).success).toBe(false);
});
