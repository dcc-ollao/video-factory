import { z } from "zod";
import { slug, type Production } from "../../src/contracts/schemas";
import { digest } from "./units";

const note = z.string().trim().min(1).max(500);
const prompt = z
  .string()
  .trim()
  .min(1)
  .max(8000)
  .refine(
    (value) =>
      !value.startsWith("@") &&
      !/[\u0000-\u0008\u000b-\u001f\u007f]/.test(value),
    "Usa texto, sin sintaxis @archivo ni caracteres de control.",
  );
export const hashSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const modelId = z
  .string()
  .max(100)
  .regex(/^[a-z0-9][a-z0-9_]*$/);
export const providerId = z.uuid().transform((value) => value.toLowerCase());
export const visualKind = z.enum(["image", "video"]);
const permissionSchema = z.strictObject({ by: note, evidence: note });
const referenceFlags = {
  image_references: "image-references",
  video_references: "video-references",
  audio_references: "audio-references",
  start_image: "start-image",
  end_image: "end-image",
  custom_reference_id: "soul-id",
} as const;
const scalarParameters = z.enum([
  "aspect_ratio",
  "resolution",
  "duration",
  "mode",
  "generate_audio",
  "sound",
  "quality",
  "seed",
  "bitrate_mode",
  "output_format",
  "negative_prompt",
  "background",
  "size",
  "width",
  "height",
  "style_id",
  "camera_model_id",
  "camera_lens_id",
  "camera_aperture_id",
  "era_id",
  "genre_id",
  "pacing_id",
  "light",
  "light_id",
]);
const scalar = z.union([
  z.number().finite(),
  z.boolean(),
  z.string().min(1).max(8000),
]);
const parameters = z.partialRecord(scalarParameters, scalar);
// Los planes e intentos históricos siguen siendo legibles. Las nuevas cotizaciones
// requieren revisar Unlimited y cotizar otro modelo para la misma toma.
const pricing = z.strictObject({
  unlimited: z.enum(["unverified", "available", "unavailable", "unsuitable"]),
  evidence: note,
  alternatives: z.array(z.strictObject({ model: modelId, parameters })).min(1),
  justification: note.optional(),
});
const referenceSchema = z.strictObject({
  role: z.enum(Object.keys(referenceFlags) as (keyof typeof referenceFlags)[]),
  id: providerId,
  authorization: permissionSchema.extend({ workspace: hashSchema }),
});
const creative = {
  sceneId: slug,
  intent: z.enum([
    "cine",
    "b-roll",
    "fotografia-publicitaria",
    "producto",
    "personaje",
    "fondo",
    "imagen-a-video",
    "movimiento-de-camara",
    "grafica",
  ]),
  technique: note,
  continuity: note,
  camera: note.optional(),
};
const generation = {
  ...creative,
  assetId: slug,
  kind: visualKind,
  model: modelId,
  prompt,
  promptAuthorization: permissionSchema,
  parameters,
  pricing: pricing.optional(),
  references: z.array(referenceSchema).max(50),
  license: note,
};
const generativeScene = z.strictObject({
  ...generation,
  mode: z.literal("generative"),
});
const hybridScene = z.strictObject({
  ...generation,
  mode: z.literal("hybrid"),
  localLayer: note,
});
export const generationSchema = z.discriminatedUnion("mode", [
  generativeScene,
  hybridScene,
]);
export const planSchema = z.strictObject({
  version: z.literal(1),
  productionId: slug,
  scenes: z
    .array(
      z.discriminatedUnion("mode", [
        z.strictObject({ ...creative, mode: z.literal("local") }),
        generativeScene,
        hybridScene,
      ]),
    )
    .min(1)
    .max(100),
});
export type Plan = z.infer<typeof planSchema>;
export type Generation = Extract<
  Plan["scenes"][number],
  { mode: "generative" | "hybrid" }
>;
export type VisualKind = z.infer<typeof visualKind>;

export const catalogEntrySchema = z.object({
  display_name: z.string().min(1),
  job_type: modelId,
  type: z.string().min(1),
});
export const modelSchema = catalogEntrySchema.extend({
  params: z.array(
    z.object({
      name: z.string(),
      type: z.string(),
      default: z.json(),
      required: z.boolean(),
      enum: z.array(z.json()).optional(),
    }),
  ),
  rules: z.array(z.object({ cel: z.string(), message: z.string() })),
});
export type Model = z.infer<typeof modelSchema>;

export function planForProduction(input: unknown, production: Production) {
  const plan = planSchema.parse(input);
  if (plan.productionId !== production.id)
    throw new Error("El plan Higgsfield pertenece a otra producción.");
  const sceneIds = plan.scenes.map(({ sceneId }) => sceneId);
  if (
    sceneIds.length !== production.scenes.length ||
    new Set(sceneIds).size !== sceneIds.length ||
    production.scenes.some(({ id }) => !sceneIds.includes(id))
  )
    throw new Error(
      "El plan debe decidir una vez por cada escena del manifest.",
    );
  const assetIds = plan.scenes.flatMap((scene) =>
    scene.mode === "local" ? [] : [scene.assetId],
  );
  if (new Set(assetIds).size !== assetIds.length)
    throw new Error(
      "Los recursos generativos del plan deben tener IDs distintos.",
    );
  return plan;
}

export function verifyReferenceScope(plan: Plan, workspace: string) {
  for (const scene of plan.scenes) {
    if (scene.mode === "local") continue;
    if (
      scene.references.some(
        ({ authorization }) => authorization.workspace !== workspace,
      )
    )
      throw new Error(
        "La autorización de referencia debe corresponder al workspace de la cotización.",
      );
  }
}

export function verifyAvailableAssetIds(production: Production, ids: string[]) {
  for (const id of ids) {
    if (production.assets.some((asset) => asset.id === id))
      throw new Error(
        "El recurso " +
          id +
          " ya existe en el manifest. Reúsalo o elige otro ID.",
      );
  }
}

export function prepareGeneration(request: Generation, model: Model) {
  if (request.model !== model.job_type || request.kind !== model.type)
    throw new Error(
      "El tipo de recurso y el modelo deben coincidir con el catálogo.",
    );
  const names = model.params.map(({ name }) => name);
  if (new Set(names).size !== names.length || !names.includes("prompt"))
    throw new Error("La CLI devolvió un esquema de modelo no compatible.");
  for (const parameter of Object.keys(request.parameters)) {
    if (!names.includes(parameter))
      throw new Error(
        "Parámetro ausente en el esquema del modelo: " + parameter + ".",
      );
  }
  for (const { role } of request.references) {
    if (!names.includes(role))
      throw new Error(
        "Rol de referencia ausente en el esquema del modelo: " + role + ".",
      );
  }
  const effective: Record<string, string | number | boolean | string[]> = {};
  const args: string[] = [];
  for (const parameter of model.params) {
    const { name, type } = parameter;
    if (Object.hasOwn(referenceFlags, name)) {
      const role = name as keyof typeof referenceFlags;
      const ids = request.references
        .filter((reference) => reference.role === role)
        .map(({ id }) => id);
      const repeated = type.split("|").includes("array");
      if (
        (ids.length === 0 && parameter.required) ||
        (!repeated && ids.length > 1)
      )
        throw new Error(
          "Cantidad inválida para el rol de referencia " + role + ".",
        );
      if (ids.length) {
        effective[role] = repeated ? ids : ids[0]!;
        args.push(...ids.map((id) => "--" + referenceFlags[role] + "=" + id));
      }
      continue;
    }
    const allowedScalar = scalarParameters.options.includes(
      name as keyof Generation["parameters"],
    );
    const isBatchSize = name === "batch_size";
    const selected =
      name === "prompt"
        ? request.prompt
        : isBatchSize
          ? 1
          : Object.hasOwn(request.parameters, name)
            ? request.parameters[name as keyof Generation["parameters"]]
            : undefined;
    const value = selected ?? parameter.default;
    if (value === null || value === undefined) {
      if (parameter.required)
        throw new Error("Falta un parámetro verificable: " + name + ".");
      continue;
    }
    const acceptable = type
      .split("|")
      .some(
        (part) =>
          (part === "integer" &&
            typeof value === "number" &&
            Number.isSafeInteger(value)) ||
          (part === "number" && typeof value === "number") ||
          (part === "boolean" && typeof value === "boolean") ||
          (part === "string" && typeof value === "string"),
      );
    if (!acceptable || (parameter.enum && !parameter.enum.includes(value)))
      throw new Error(
        "Parámetro incompatible con el esquema actual: " + name + ".",
      );
    const scalarValue = scalar.parse(value);
    if (typeof scalarValue === "string") {
      const isPrompt = name === "prompt" || name === "negative_prompt";
      if (isPrompt) prompt.parse(scalarValue);
      else if (!/^[a-zA-Z0-9][a-zA-Z0-9_.: -]{0,99}$/.test(scalarValue))
        throw new Error(
          "Valor de texto no admitido para el parámetro " + name + ".",
        );
    }
    const formats =
      request.kind === "image" ? ["png", "jpg", "jpeg", "webp"] : ["mp4"];
    if (
      name === "output_format" &&
      (typeof scalarValue !== "string" || !formats.includes(scalarValue))
    )
      throw new Error(
        "El formato de salida no es compatible con la importación local de este recurso.",
      );
    if (
      name === "duration" &&
      (typeof scalarValue !== "number" || scalarValue <= 0)
    )
      throw new Error("La duración del video debe ser positiva.");
    if (
      !allowedScalar &&
      !isBatchSize &&
      name !== "prompt" &&
      parameter.required
    )
      throw new Error(
        "Parámetro obligatorio fuera del flujo visual: " + name + ".",
      );
    effective[name] = scalarValue;
    if (allowedScalar || isBatchSize || name === "prompt")
      args.push("--" + name + "=" + String(scalarValue));
  }
  const fingerprint = digest({ model, effective });
  return { args, effective, fingerprint };
}
