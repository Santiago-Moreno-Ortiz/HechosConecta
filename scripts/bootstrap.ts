import "dotenv/config";
import { bootstrap } from "../src/modules/auth/accounts";
import { AccessError } from "../src/modules/auth/policy";
import { database } from "../src/lib/database";

try {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
  const [email, name, password] = Buffer.concat(chunks).toString().split("\n");
  await bootstrap({ email, name, password });
  console.log("Administrador creado.");
} catch (e) {
  console.error(e instanceof AccessError ? e.message : "No se pudo crear el administrador. Comprueba los datos y la configuración.");
  process.exitCode = 1;
} finally { await database().$disconnect(); }
