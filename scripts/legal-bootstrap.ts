import "dotenv/config";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";
import { bootstrapMandate, mandateInput } from "../src/modules/legal/authority";

if (process.env.HECHOS_LEGAL_BOOTSTRAP !== "enabled" || process.argv[2] !== "--confirmar-verificacion-externa") {
  throw new Error("Proceso deshabilitado: se exige activación explícita y confirmación de verificación externa supervisada.");
}
let json = "";
for await (const chunk of process.stdin) {
  json += String(chunk);
  if (json.length > 20000) throw new Error("Entrada demasiado grande.");
}
const payload: unknown = JSON.parse(json);
if (!payload || typeof payload !== "object" || !("verifierEmail" in payload) || typeof payload.verifierEmail !== "string" || !("verifierPassword" in payload) || typeof payload.verifierPassword !== "string" || !("mandate" in payload)) throw new Error("Datos de incorporación inválidos.");
try {
  // La credencial solo identifica la cuenta; la facultad institucional se verifica fuera del sistema.
  const db = database();
  const verifier = await db.user.findUnique({ where: { email: payload.verifierEmail.trim().toLowerCase() } });
  const credential = verifier && await db.account.findFirst({ where: { userId: verifier.id, providerId: "credential" } });
  const context = await engine(db).$context;
  if (!verifier || !credential?.password || !await context.password.verify({ password: payload.verifierPassword, hash: credential.password })) throw new Error("No se pudo identificar a la persona verificadora.");
  const result = await bootstrapMandate(verifier.id, mandateInput.parse(payload.mandate));
  console.log("Designación inicial registrada:", result.id);
} finally { await database().$disconnect(); }
