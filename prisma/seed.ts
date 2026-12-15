import "dotenv/config";
import { database } from "../src/lib/database";
import { initialSettings } from "../src/modules/settings/defaults";

const client = database();
try {
  await client.siteSettings.upsert({
    where: { id: initialSettings.id },
    create: initialSettings,
    update: {},
  });
} catch {
  console.error("No se pudo inicializar la configuración del sitio.");
  process.exitCode = 1;
} finally {
  await client.$disconnect();
}
