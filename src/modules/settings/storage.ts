import { mkdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { assetId } from "./institution";

export interface InstitutionalStorage {
  write(id: string, bytes: Buffer): Promise<void>;
  read(id: string): Promise<Buffer>;
  size(id: string): Promise<number>;
  remove(id: string): Promise<void>;
}

export function localStorage(directory: string): InstitutionalStorage {
  const root = resolve(directory);
  const path = (id: string) => resolve(root, assetId.parse(id) + ".image");

  return {
    async write(id, bytes) {
      const file = path(id);
      await mkdir(root, { recursive: true, mode: 0o700 });
      await writeFile(file, bytes, { flag: "wx", mode: 0o600, flush: true });
    },
    async read(id) { return readFile(path(id)); },
    async size(id) {
      const entry = await stat(path(id));
      return entry.isFile() ? entry.size : 0;
    },
    async remove(id) { await unlink(path(id)); },
  };
}

export function institutionalStorage() {
  const directory = resolve(process.env.INSTITUTION_ASSET_DIR ?? "media/institution");
  const withinProject = relative(process.cwd(), directory);
  const outside = isAbsolute(withinProject) || withinProject === ".." || withinProject.startsWith(".." + sep);
  if (!outside && withinProject !== "media" && !withinProject.startsWith("media" + sep)) {
    throw new Error("Usa media/ o una carpeta externa para las imágenes institucionales.");
  }
  return localStorage(directory);
}
