import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, isAbsolute, join, resolve } from "node:path";
import { z } from "zod";
import { catalogEntrySchema, modelId, modelSchema, providerId } from "./plan";
import { balanceUnits, creditUnits, digest } from "./units";
import { jobStatus } from "./ledger";

const workspaceSchema = z.object({
  id: providerId,
  plan_type: z.string().min(1),
  credits: z.number().finite(),
  is_selected: z.literal(true),
});
const accountSchema = z.object({
  subscription_plan_type: z.string().min(1),
});
const quoteSchema = z.object({
  credits: z.number().finite().nonnegative(),
  adjustments: z
    .union([z.array(z.unknown()).length(0), z.strictObject({})])
    .nullish(),
});
const createSchema = z.array(providerId).length(1);
const jobSchema = z.object({
  id: providerId,
  status: jobStatus,
  job_type: modelId.optional(),
  job_set_type: modelId.optional(),
  created_at: z.string().optional(),
  result_url: z.string().max(16000).nullish(),
  params: z.record(z.string(), z.json()).nullish(),
});

function nativeBinary() {
  const override = process.env.VIDEO_FACTORY_HIGGSFIELD_BIN;
  const windows = process.platform === "win32";
  if (override) {
    if (
      !isAbsolute(override) ||
      (windows && !/\.exe$/i.test(override)) ||
      !existsSync(override) ||
      !statSync(override).isFile()
    )
      throw new Error(
        "VIDEO_FACTORY_HIGGSFIELD_BIN debe apuntar al binario nativo, con ruta absoluta.",
      );
    return override;
  }
  const search = (process.env.PATH ?? "")
    .split(delimiter)
    .map((path) => path.replace(/^"|"$/g, ""))
    .filter(isAbsolute);
  const candidates = search.flatMap((folder) =>
    windows
      ? [
          join(
            folder,
            "node_modules",
            "@higgsfield",
            "cli",
            "vendor",
            "hf.exe",
          ),
          join(folder, "higgsfield.exe"),
        ]
      : [
          resolve(
            folder,
            "..",
            "lib",
            "node_modules",
            "@higgsfield",
            "cli",
            "vendor",
            "hf",
          ),
          join(folder, "higgsfield"),
          join(folder, "hf"),
        ],
  );
  const binary = candidates.find(
    (path) => existsSync(path) && statSync(path).isFile(),
  );
  if (!binary)
    throw new Error(
      "Falta Higgsfield CLI 1.2.2. Instala @higgsfield/cli o configura VIDEO_FACTORY_HIGGSFIELD_BIN.",
    );
  return binary;
}

export type Invoke = (args: string[], workspaceId?: string) => unknown;

function execute(binary: string, args: string[], workspaceId?: string) {
  // Evita que un UUID se convierta en una ruta relativa a un archivo de la producción.
  const cwd = mkdtempSync(join(tmpdir(), "vf-higgsfield-"));
  try {
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !/^HIGGSFIELD_/i.test(key)),
    );
    env.HIGGSFIELD_DISABLE_TELEMETRY = "1";
    env.HIGGSFIELD_NO_UPDATE_CHECK = "1";
    if (workspaceId) env.HIGGSFIELD_WORKSPACE_ID = workspaceId;
    const result = spawnSync(binary, args, {
      cwd,
      env,
      encoding: "utf8",
      windowsHide: true,
      shell: false,
      timeout: 45_000,
      maxBuffer: 8 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (result.error || result.status !== 0) {
      if (
        /session expired|unauthorized|not logged in|authentication required|(?:higgsfield|hf) auth login/i.test(
          result.stderr ?? "",
        )
      )
        throw new Error(
          "Sesión Higgsfield inaccesible. Comprueba el acceso y, si caducó, usa higgsfield auth login.",
        );
      throw new Error(
        "Falló Higgsfield CLI al ejecutar " +
          args.slice(0, 2).join(" ") +
          ". Comprueba sesión, red, acceso al workspace y parámetros del modelo.",
      );
    }
    return result.stdout;
  } finally {
    rmdirSync(cwd);
  }
}

export function connectCli() {
  const binary = nativeBinary();
  const version = execute(binary, ["version"]).trim();
  if (!/^higgsfield 1\.2\.2(?:\s|$)/.test(version))
    throw new Error("Instala la versión compatible de Higgsfield CLI (1.2.2).");
  return createCli((args, workspaceId) => {
    const output = execute(binary, [...args, "--json"], workspaceId);
    try {
      return JSON.parse(output) as unknown;
    } catch {
      throw new Error(
        "Higgsfield CLI devolvió JSON ilegible para " +
          args.slice(0, 2).join(" ") +
          ".",
      );
    }
  });
}

function decode<T>(schema: z.ZodType<T>, data: unknown, operation: string) {
  const parsed = schema.safeParse(data);
  if (!parsed.success)
    throw new Error(
      "Higgsfield CLI devolvió datos incompatibles en " + operation + ".",
    );
  return parsed.data;
}

export function createCli(invoke: Invoke) {
  return {
    workspace(workspaceId?: string) {
      if (workspaceId) providerId.parse(workspaceId);
      const result = workspaceSchema.safeParse(
        invoke(["workspace", "status"], workspaceId),
      );
      if (!result.success)
        throw new Error(
          "Selecciona un workspace autorizado con higgsfield workspace list y workspace set.",
        );
      const workspace = result.data;
      if (workspaceId && workspace.id !== workspaceId)
        throw new Error(
          "La CLI consultó un workspace distinto del solicitado.",
        );
      return {
        id: workspace.id,
        key: digest(workspace.id),
        plan: workspace.plan_type,
        balance: balanceUnits(workspace.credits),
      };
    },
    account(workspaceId: string) {
      const account = decode(
        accountSchema,
        invoke(["account", "status"], workspaceId),
        "account status",
      );
      // El email y el saldo de la cuenta personal no describen el saldo del workspace.
      return account.subscription_plan_type;
    },
    catalog(workspaceId: string) {
      return decode(
        z.array(catalogEntrySchema).min(1),
        invoke(["model", "list"], workspaceId),
        "model list",
      );
    },
    model(workspaceId: string, model: string) {
      return decode(
        modelSchema,
        invoke(["model", "get", modelId.parse(model)], workspaceId),
        "model get",
      );
    },
    quote(workspaceId: string, model: string, args: string[]) {
      const quote = decode(
        quoteSchema,
        invoke(
          ["generate", "cost", modelId.parse(model), ...args],
          workspaceId,
        ),
        "generate cost",
      );
      return creditUnits(quote.credits);
    },
    create(workspaceId: string, model: string, args: string[]) {
      const ids = decode(
        createSchema,
        invoke(
          ["generate", "create", modelId.parse(model), ...args],
          workspaceId,
        ),
        "generate create",
      );
      return ids[0]!;
    },
    job(workspaceId: string, jobId: string) {
      const id = providerId.parse(jobId);
      const job = decode(
        jobSchema,
        invoke(["generate", "get", id], workspaceId),
        "generate get",
      );
      if (job.id !== id)
        throw new Error(
          "La respuesta de Higgsfield corresponde a otro trabajo.",
        );
      return job;
    },
  };
}

export type HiggsfieldCli = ReturnType<typeof createCli>;
