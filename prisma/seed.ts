import "dotenv/config";
import { database } from "../src/lib/database";
import { snapshotOf } from "../src/modules/settings/brand";
import { defaultInstitution } from "../src/modules/settings/institution";
import { initialSettings } from "../src/modules/settings/defaults";

const client = database();
try {
  await client.$transaction(async db => {
    const row = await db.siteSettings.upsert({
      where: { id: initialSettings.id },
      create: { ...defaultInstitution, ...initialSettings },
      update: {},
    });
    if (row.version === 1) {
      await db.institutionVersion.upsert({
        where: { version: 1 },
        create: { version: 1, snapshot: snapshotOf(row), changed: [], operation: "initial" },
        update: {},
      });
    }
  });
} catch {
  console.error("No se pudo inicializar la configuración del sitio.");
  process.exitCode = 1;
} finally {
  await client.$disconnect();
}
