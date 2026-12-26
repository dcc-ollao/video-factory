import { randomUUID } from "node:crypto";
import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";
import { z } from "zod";
import { slug } from "../../src/contracts/schemas";
import { generationSchema, hashSchema, modelId, providerId } from "./plan";

const units = z.number().int().min(0);
const date = z.iso.datetime();
const note = z.string().trim().min(1).max(500);
const snapshotSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
);
export const quoteSchema = z.strictObject({
  version: z.literal(1),
  production: slug,
  planHash: hashSchema,
  workspace: hashSchema,
  plan: note,
  createdAt: date,
  balance: units,
  // Opcionales solo para poder consultar y conciliar registros anteriores.
  priorCommitments: units.optional(),
  resources: z
    .array(
      z.strictObject({
        assetId: slug,
        sceneId: slug,
        fingerprint: hashSchema,
        estimate: units,
        previousAttempt: providerId.nullable().optional(),
        alternatives: z
          .array(z.strictObject({ model: modelId, estimate: units }))
          .min(1)
          .optional(),
      }),
    )
    .min(1),
});
export type Quote = z.infer<typeof quoteSchema>;
export const approvalSchema = z.strictObject({
  id: hashSchema,
  quote: quoteSchema,
  max: units,
  approvedCredits: units.optional(),
  approvedAt: date,
  by: note,
  evidence: note,
});

export const jobStatus = z.enum([
  "queued",
  "pending",
  "processing",
  "running",
  "in_progress",
  "completed",
  "failed",
  "cancelled",
  "canceled",
  "nsfw",
]);
const reviewSchema = z.strictObject({
  decision: z.enum(["approved", "rejected"]),
  at: date,
  by: note,
  notes: note,
  sha256: hashSchema,
});
export const mediaSchema = z.strictObject({
  extension: z.enum(["png", "jpg", "webp", "mp4"]),
  sha256: hashSchema,
  bytes: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  seconds: z.number().positive().optional(),
});
export type Media = z.infer<typeof mediaSchema>;
const attemptSchema = z.strictObject({
  id: providerId,
  production: slug,
  brandId: slug.optional(),
  request: generationSchema,
  effective: snapshotSchema,
  workspacePlan: note,
  approvalId: hashSchema,
  createdAt: date,
  estimate: units,
  confirmed: z
    .strictObject({
      units,
      transactionId: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,127}$/),
      checkedAt: date,
      by: note,
      evidence: note,
      source: z.literal("operator-receipt"),
      settlement: z
        .strictObject({ checkedAt: date, by: note, evidence: note })
        .optional(),
    })
    .nullable(),
  submission: z.discriminatedUnion("state", [
    z.strictObject({ state: z.literal("reserved") }),
    z.strictObject({ state: z.literal("unknown") }),
    z.strictObject({
      state: z.literal("submitted"),
      jobId: providerId,
      status: jobStatus.optional(),
      recovery: z
        .strictObject({
          ...reviewSchema.pick({ at: true, by: true }).shape,
          evidence: note,
        })
        .optional(),
    }),
  ]),
  media: mediaSchema.optional(),
  review: reviewSchema.optional(),
});
export type Attempt = z.infer<typeof attemptSchema>;

const stateSchema = z.strictObject({
  version: z.literal(1),
  workspace: hashSchema,
  approvals: z.array(approvalSchema),
  attempts: z.array(attemptSchema),
});
export type State = z.infer<typeof stateSchema>;

export function syncDirectory(directory: string) {
  if (process.platform === "win32") return;
  const fd = openSync(directory, "r");
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

export function realDirectory(path: string) {
  // Crea y verifica cada nivel para no seguir enlaces al inicializar un almacén.
  const directory = resolve(path);
  if (!existsSync(directory)) {
    realDirectory(dirname(directory));
    try {
      mkdirSync(directory, { mode: 0o700 });
    } catch (error) {
      if (!isAlreadyPresent(error)) throw error;
    }
  }
  if (resolve(realpathSync(directory)) !== directory)
    throw new Error(
      "Usa una ruta real para el almacén de Higgsfield, sin enlaces.",
    );
  return directory;
}

export function atomicJson(path: string, value: unknown) {
  const folder = realDirectory(dirname(path));
  const pending = join(folder, ".vf-" + randomUUID() + ".json");
  try {
    const fd = openSync(pending, "wx", 0o600);
    try {
      writeFileSync(fd, JSON.stringify(value, null, 2) + "\n");
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(pending, path);
    syncDirectory(folder);
  } finally {
    rmSync(pending, { force: true });
  }
}

export function readJson(path: string): unknown {
  if (resolve(realpathSync(path)) !== resolve(path))
    throw new Error("No se aceptan enlaces en el almacén de Higgsfield.");
  const input = readFileSync(path, "utf8").replace(/^\uFEFF/, "");
  try {
    return JSON.parse(input) as unknown;
  } catch {
    throw new Error(
      "JSON local de Higgsfield inválido. Revisa el plan o registro.",
    );
  }
}

function isAlreadyPresent(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "EEXIST";
}

export class Ledger {
  constructor(
    private readonly root = join(homedir(), ".video-factory", "higgsfield"),
  ) {}

  workspaces() {
    if (!existsSync(this.root)) return [];
    return readdirSync(realDirectory(this.root), { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isDirectory() && hashSchema.safeParse(entry.name).success,
      )
      .map((entry) => entry.name)
      .sort();
  }

  read(workspace: string): State {
    const path = join(this.folder(workspace), "ledger.json");
    if (!existsSync(path))
      return { version: 1, workspace, approvals: [], attempts: [] };
    const state = stateSchema.parse(readJson(path));
    if (state.workspace !== workspace)
      throw new Error("El registro pertenece a otro workspace.");
    return state;
  }

  async locked<T>(
    workspace: string,
    work: (state: State, save: () => void) => T | Promise<T>,
  ) {
    const folder = this.folder(workspace);
    return lockDirectory(
      join(folder, "lock"),
      "Hay una operación Higgsfield pendiente en este workspace. Consulta el registro antes de reintentar.",
      async () => {
        const state = this.read(workspace);
        const save = () =>
          atomicJson(join(folder, "ledger.json"), stateSchema.parse(state));
        return await work(state, save);
      },
    );
  }

  private folder(workspace: string) {
    return realDirectory(join(this.root, hashSchema.parse(workspace)));
  }
}

export async function lockDirectory<T>(
  path: string,
  contention: string,
  work: () => T | Promise<T>,
) {
  try {
    mkdirSync(path, { mode: 0o700 });
  } catch (error) {
    if (isAlreadyPresent(error)) throw new Error(contention);
    throw error;
  }
  try {
    return await work();
  } finally {
    rmdirSync(path);
  }
}
