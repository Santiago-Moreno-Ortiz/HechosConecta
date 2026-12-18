import { constants, createWriteStream } from "node:fs";
import { mkdir, open, readFile, realpath, rename, statfs, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { isWithin, privateStorageDirectory } from "../../lib/private-storage-directory";
import { AccessError } from "../auth/policy";
import { mediaId, type Kind } from "./contracts";

export const MiB = 1024 * 1024;
export const diskReserve = 128 * MiB;
export const uploadTimeout = 20 * 60 * 1000;

function configured(name: string, fallback: number, maximum: number) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum) throw new Error("Límite multimedia inválido.");
  return value * MiB;
}

export function mediaLimits(): Record<Kind, number> {
  return {
    VIDEO: configured("MEDIA_VIDEO_MAX_MIB", 500, 2000),
    IMAGE: configured("MEDIA_IMAGE_MAX_MIB", 10, 10),
    PDF: configured("MEDIA_PDF_MAX_MIB", 20, 80),
    SUBTITLE: configured("MEDIA_VTT_MAX_MIB", 1, 4),
  };
}

export function libraryCapacity() {
  return configured("MEDIA_LIBRARY_MAX_MIB", 10 * 1024, 1024 * 1024);
}

export interface MediaStorage {
  stage(id: string, source: ReadableStream<Uint8Array>, max: number, signal: AbortSignal): Promise<number>;
  withStageFile<T>(id: string, operation: (path: string) => Promise<T>): Promise<T>;
  readStage(id: string): Promise<Buffer>;
  replaceStage(id: string, bytes: Buffer): Promise<void>;
  writePreview(id: string, bytes: Buffer): Promise<void>;
  commit(id: string): Promise<void>;
  available(): Promise<number>;
  open(id: string, preview: boolean, size: number, range?: { start: number; end: number }): Promise<Readable>;
  removeIncomplete(id: string): Promise<void>;
}

export async function mediaStorage(directory = process.env.MEDIA_ASSET_DIR ?? "media/library"): Promise<MediaStorage> {
  const root = privateStorageDirectory(directory);
  const institution = privateStorageDirectory(process.env.INSTITUTION_ASSET_DIR ?? "media/institution");
  if (isWithin(root, institution) || isWithin(institution, root)) throw new Error("Las bibliotecas deben usar directorios separados.");
  await mkdir(root, { recursive: true, mode: 0o700 });
  const physical = privateStorageDirectory(await realpath(root));
  const institutionPhysical = await realpath(institution).catch(() => institution);
  if (isWithin(physical, institutionPhysical) || isWithin(institutionPhysical, physical)) {
    throw new Error("Las bibliotecas deben usar directorios separados.");
  }
  const path = (id: string, suffix: string) => resolve(physical, mediaId.parse(id).toLowerCase() + suffix);
  const part = (id: string) => path(id, ".upload");
  const file = (id: string, preview = false) => path(id, preview ? ".preview" : ".media");
  async function available() {
    const space = await statfs(physical);
    return space.bavail * space.bsize;
  }

  return {
    async stage(id, source, max, signal) {
      let bytes = 0;
      let checkAt = 16 * MiB;
      const counter = new Transform({
        transform(chunk: Buffer, _encoding, done) {
          bytes += chunk.byteLength;
          if (bytes > max) {
            done(new AccessError(413, "El archivo supera el tamaño anunciado o permitido."));
          } else if (bytes < checkAt) {
            done(null, chunk);
          } else {
            checkAt = bytes + 16 * MiB;
            void available().then(space => {
              if (space < diskReserve) done(new AccessError(507, "No queda espacio suficiente para terminar la carga."));
              else done(null, chunk);
            }, done);
          }
        },
      });
      await pipeline(
        Readable.fromWeb(source as NodeReadableStream<Uint8Array>), counter,
        createWriteStream(part(id), { flags: "wx", mode: 0o600, flush: true }),
        { signal },
      );
      return bytes;
    },
    async withStageFile(id, operation) { return operation(part(id)); },
    async readStage(id) { return readFile(part(id)); },
    async replaceStage(id, bytes) { await writeFile(part(id), bytes, { mode: 0o600, flush: true }); },
    async writePreview(id, bytes) { await writeFile(file(id, true), bytes, { flag: "wx", mode: 0o600, flush: true }); },
    async commit(id) { await rename(part(id), file(id)); },
    available,
    async open(id, preview, size, range) {
      const handle = await open(file(id, preview), constants.O_RDONLY | constants.O_NOFOLLOW)
        .catch(() => { throw new AccessError(404, "Archivo no disponible."); });
      try {
        const stat = await handle.stat();
        if (!stat.isFile() || stat.size !== size) throw new AccessError(404, "Archivo no disponible.");
        return handle.createReadStream({ ...range, highWaterMark: 64 * 1024, autoClose: true });
      } catch (error) {
        await handle.close();
        throw error;
      }
    },
    async removeIncomplete(id) {
      await Promise.all([part(id), file(id), file(id, true)].map(entry => unlink(entry).catch(error => {
        if (error.code !== "ENOENT") throw error;
      })));
    },
  };
}
