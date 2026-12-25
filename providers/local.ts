import {
  closeSync,
  constants,
  copyFileSync,
  mkdirSync,
  openSync,
  readSync,
  realpathSync,
  statSync,
  unlinkSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { basename, isAbsolute, join, relative, resolve, sep } from "node:path";
import {
  assetSchema,
  type Asset,
  type Production,
} from "../src/contracts/schemas";

import { probeAsset } from "./probe";
import { providerAvailability } from "./catalog";

export const localProvider = {
  import(
    production: Pick<Production, "id" | "budget">,
    options: {
      id: string;
      input: string;
      kind: Asset["kind"];
      source: string;
      license: string;
    },
  ): Asset {
    const estimate = providerAvailability.local.estimateCents;
    if (estimate > production.budget.maxCents)
      throw new Error("El costo supera el presupuesto.");
    const input = resolve(options.input);
    if (!statSync(input).isFile())
      throw new Error("El recurso debe ser un archivo.");
    const asset = assetSchema.parse({
      id: options.id,
      kind: options.kind,
      file: basename(input),
      provenance: {
        provider: "local",
        sha256: localFileDigest(input),
        source: options.source,
        license: options.license,
      },
    });
    probeAsset(input, asset.kind, true);
    const folder = createProductionAssetDirectory(production.id);
    try {
      copyFileSync(input, join(folder, asset.file), constants.COPYFILE_EXCL);
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        error.code === "EEXIST"
      ) {
        throw new Error(`Ya existe el archivo ${asset.file} en la producción.`);
      }
      throw error;
    }
    const target = join(folder, asset.file);
    if (localFileDigest(target) !== asset.provenance.sha256) {
      unlinkSync(target);
      throw new Error("El recurso cambió durante la copia.");
    }
    return asset;
  },
} as const;

const inside = (root: string, path: string) => {
  const traversal = relative(root, path);
  return (
    traversal !== ".." &&
    !traversal.startsWith(`..${sep}`) &&
    !isAbsolute(traversal)
  );
};
export const productionAssetDirectory = (id: string) =>
  resolve("public", "productions", id);
export const brandAssetDirectory = (id: string) =>
  resolve("public", "brands", id);

export function createProductionAssetDirectory(id: string) {
  const target = productionAssetDirectory(id);
  for (const directory of [
    resolve("public"),
    resolve("public", "productions"),
    target,
  ]) {
    mkdirSync(directory, { recursive: true });
    if (resolve(directory) !== resolve(realpathSync(directory)))
      throw new Error(
        "La carpeta de recursos debe ser una ruta local sin enlaces.",
      );
  }
  return target;
}

export function localFileDigest(path: string) {
  const hash = createHash("sha256");
  const block = Buffer.alloc(1024 * 1024);
  const fd = openSync(path, "r");
  try {
    for (let count = readSync(fd, block); count; count = readSync(fd, block))
      hash.update(block.subarray(0, count));
  } finally {
    closeSync(fd);
  }
  return hash.digest("hex");
}

export function verifyLocalFile(directory: string, file: string) {
  const path = resolve(directory, file);
  try {
    const pathOnDisk = realpathSync(path);
    const rootOnDisk = realpathSync(directory);
    if (
      !inside(directory, path) ||
      !inside(realpathSync(resolve("public")), pathOnDisk) ||
      !inside(rootOnDisk, pathOnDisk) ||
      !statSync(pathOnDisk).isFile()
    ) {
      throw new Error("ruta fuera del área permitida o archivo inválido");
    }
  } catch (error) {
    throw new Error(
      `Recurso inválido o faltante: ${relative(process.cwd(), path)}. ${error instanceof Error ? error.message : ""}`,
    );
  }
}
