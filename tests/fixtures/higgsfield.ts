import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createCli } from "../../providers/higgsfield/cli";
import { Ledger } from "../../providers/higgsfield/ledger";
import {
  modelSchema,
  planSchema,
  type VisualKind,
} from "../../providers/higgsfield/plan";
import { creditUnits, digest } from "../../providers/higgsfield/units";
import { createWorkflow } from "../../providers/higgsfield/workflow";

export const fakeWorkspace = "a4101195-0537-46f4-a745-574a925c29cd";
export const alternativeWorkspace = "4719d86a-2372-41e5-a909-94505f9a06cd";
export const fakeJob = "6a4bcae2-5ed2-4865-b1a0-3f07a693ff48";
export const fakeMedia = "ec1fe405-0396-45a6-9d2d-1bf440b67fb8";
export const fakeWorkspaceKey = digest(fakeWorkspace);
const imageModel = "z_image";
const videoModel = "fixture_video";
export const fixtureModel = (kind: VisualKind) =>
  modelSchema.parse({
    job_type: kind === "image" ? imageModel : videoModel,
    type: kind,
    display_name: "Modelo fixture",
    rules: [],
    params: [
      { name: "prompt", type: "string", required: true, default: null },
      {
        name: "aspect_ratio",
        type: "string",
        required: false,
        default: "16:9",
        enum: ["16:9", "9:16"],
      },
      {
        name: "image_references",
        type: "array",
        required: false,
        default: null,
      },
      ...(kind === "video"
        ? [
            { name: "duration", type: "integer", required: false, default: 5 },
            {
              name: "generate_audio",
              type: "boolean",
              required: false,
              default: false,
            },
          ]
        : []),
    ],
  });

export function fixturePlan(
  productionId = "higgsfield-test",
  kind: VisualKind = "image",
) {
  return planSchema.parse({
    version: 1,
    productionId,
    scenes: [
      {
        sceneId: "demo",
        mode: "hybrid",
        intent: "producto",
        assetId: "fondo",
        model: kind === "image" ? imageModel : videoModel,
        kind,
        technique: "Prueba sintética",
        continuity: "Paleta del equipo",
        localLayer: "Tipografía y dispositivo del montaje",
        prompt: "Public fixture prompt",
        promptAuthorization: {
          by: "Creative Test",
          evidence: "fixture-prompt",
        },
        parameters: {},
        pricing: {
          unlimited: "unavailable",
          evidence: "Cuenta sintética sin Unlimited",
          alternatives: [{ model: kind + "_alternative", parameters: {} }],
        },
        references: [],
        license: "Fixture local",
      },
      {
        sceneId: "resultado",
        mode: "local",
        intent: "grafica",
        technique: "React",
        continuity: "Misma paleta",
      },
    ],
  });
}

export function mockCli(
  root: string,
  options: {
    quote?: (model: string) => unknown;
    create?: () => unknown;
    workspace?: () => string;
    balance?: () => number;
    model?: (kind: VisualKind) => unknown;
    job?: () => unknown;
  } = {},
) {
  const calls: { args: string[]; workspace?: string }[] = [];
  const ledger = new Ledger(root);
  const cli = createCli((args, workspace) => {
    calls.push({ args, workspace });
    const command = args.slice(0, 2).join(" ");
    if (command === "workspace status")
      return {
        id: options.workspace?.() ?? fakeWorkspace,
        plan_type: "plus",
        credits: options.balance?.() ?? 100,
        is_selected: true,
        name: "private fixture",
      };
    if (workspace !== (options.workspace?.() ?? fakeWorkspace))
      throw new Error("Fixture workspace mismatch");
    if (command === "model get") {
      const kind =
        args[2] === imageModel || args[2] === "image_alternative"
          ? "image"
          : "video";
      if (args[2]?.endsWith("_alternative"))
        return { ...fixtureModel(kind), job_type: args[2] };
      return options.model?.(kind) ?? fixtureModel(kind);
    }
    if (command === "generate cost")
      return options.quote?.(args[2]!) ?? { credits: 2 };
    if (command === "generate create")
      return options.create ? options.create() : [randomUUID()];
    if (command === "generate get" && options.job) return options.job();
    throw new Error("Unexpected command in fixture: " + command);
  });
  const workflow = createWorkflow(cli, ledger);
  const approve = async (plan = fixturePlan(), max = "5") =>
    workflow.approve(plan, workflow.quote(plan).ticket, {
      max: creditUnits(max),
      by: "Fixture Approver",
      evidence: "Autorizo hasta " + max + " créditos de Higgsfield",
    });
  return { cli, workflow, ledger, approve, calls };
}

export function tempRoot() {
  const parent = resolve("output", "higgsfield-fixtures");
  mkdirSync(parent, { recursive: true });
  return mkdtempSync(join(realpathSync(parent), "run-"));
}

export function cleanFixture(directory: string, parent: string) {
  const target = realpathSync(directory);
  if (target !== resolve(directory) || dirname(target) !== realpathSync(parent))
    throw new Error("Ruta de fixture fuera de su carpeta.");
  rmSync(target, { recursive: true });
}
