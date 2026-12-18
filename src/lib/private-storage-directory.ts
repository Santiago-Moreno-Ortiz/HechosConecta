import { isAbsolute, relative, resolve, sep } from "node:path";

export function isWithin(directory: string, root: string) {
  const path = relative(root, directory);
  return !isAbsolute(path) && path !== ".." && !path.startsWith(".." + sep);
}

export function privateStorageDirectory(value: string) {
  const directory = resolve(value);
  if (isWithin(directory, process.cwd()) && !isWithin(directory, resolve("media"))) {
    throw new Error("Usa media/ o una carpeta externa para el almacenamiento privado.");
  }
  return directory;
}
