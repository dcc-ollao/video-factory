import {
  constants,
  copyFileSync,
  existsSync,
  readFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { atomicJson, realDirectory } from "../providers/higgsfield/ledger";
import { digest } from "../providers/higgsfield/units";
import { localFileDigest } from "../providers/local";

export function cached(
  kind: "proxy" | "transcript" | "asset",
  ext: "mp4" | "json" | "png",
  dependencies: unknown,
  build: (path: string) => void,
) {
  const key = digest({ kind, ext, dependencies });
  const folder = realDirectory(join("output", "cache", kind, key));
  const path = join(folder, "media." + ext),
    receipt = join(folder, "integrity.json");
  if (existsSync(path) && existsSync(receipt)) {
    try {
      const index = JSON.parse(readFileSync(receipt, "utf8"));
      if (index.key === key && index.sha256 === localFileDigest(path))
        return { key, path, hit: true };
    } catch {
      /* Una entrada incompleta se reconstruye desde los originales. */
    }
  }
  const temp = join(folder, "." + randomUUID() + "." + ext);
  try {
    build(temp);
    const sha256 = localFileDigest(temp);
    renameSync(temp, path);
    atomicJson(receipt, { key, sha256 });
  } finally {
    rmSync(temp, { force: true });
  }
  return { key, path, hit: false };
}

export function publishImage(source: string, path: string) {
  const temp = path + "." + randomUUID() + ".tmp";
  copyFileSync(source, temp, constants.COPYFILE_EXCL);
  try {
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}
