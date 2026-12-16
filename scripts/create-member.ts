import "dotenv/config";
import { settings } from "../src/modules/auth/config";

async function create() {
  if (!process.stdout.isTTY) throw new Error("Usa un terminal privado.");
  const origin = settings().origin;
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
  const [admin, password, email, name] = Buffer.concat(chunks).toString().split("\n");
  function post(path: string, data: unknown, cookie = "") {
    return fetch(origin + "/api/auth/" + path, { method: "POST", redirect: "error",
      headers: { origin, "content-type": "application/json", cookie }, body: JSON.stringify(data) });
  }
  const login = await post("sign-in/email", { email: admin, password });
  if (!login.ok) throw new Error("El inicio de sesión ha fallado.");
  const cookie = login.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
  try {
    const result = await post("members/create", { email, name: name || undefined }, cookie);
    if (!result.ok) throw new Error("El alta ha fallado.");
    const account = await result.json();
    process.stdout.write("Contraseña temporal (entrega privada única): " + account.temporaryPassword + "\n");
  } finally {
    const closed = await post("sign-out", {}, cookie);
    if (!closed.ok) throw new Error("Comprueba el cierre de la sesión administrativa.");
  }
}
create().catch(() => {
  console.error("La operación no se ha completado. Comprueba la sesión, el correo y el servicio.");
  process.exitCode = 1;
});
