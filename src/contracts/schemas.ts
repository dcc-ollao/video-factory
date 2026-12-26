import { z } from "zod";
import { formatNames, formats, frameRates } from "./presets";

export const slug = z
  .string()
  .max(70)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Usa minúsculas, números y guiones simples.",
  );
const text = z.string().trim().min(1);
const frame = z.number().int().nonnegative();
const duration = frame.positive();
const rgb = z.string().regex(/^#[\da-f]{6}$/i);
export const assetPath = z
  .string()
  .max(240)
  .regex(
    /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9][a-zA-Z0-9_.-]*\.[a-zA-Z0-9]+$/,
    "Usa una ruta relativa POSIX sin segmentos especiales.",
  );

export const providers = [
  "local",
  "fal",
  "higgsfield",
  "elevenlabs",
  "comfyui",
] as const;
export const templateNames = [
  "saas-launch",
  "product-demo",
  "instagram-reel",
  "corporate",
  "technical-explainer",
  "logo-reveal",
] as const;
export const sceneKinds = [
  "title",
  "type",
  "product",
  "data",
  "end",
  "logo",
] as const;
export const transitions = [
  "fade",
  "slide",
  "mask",
  "wipe",
  "scale",
  "match-cut",
] as const;
export const fontNames = ["Manrope Variable", "IBM Plex Mono"] as const;
const fontFamily = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9 -]{0,49}$/);

export const brandSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    id: slug,
    status: z.enum(["provisional", "official", "demo", "template"]),
    name: text,
    description: text,
    audience: text,
    valueProposition: text.nullable(),
    personality: z.array(text).min(1),
    tone: text,
    tokens: z.strictObject({
      ink: rgb,
      paper: rgb,
      accent: rgb,
      dim: rgb,
      edge: rgb.optional(),
      displayFont: fontFamily,
      monoFont: fontFamily,
    }),
    themes: z
      .partialRecord(
        z.enum(["ink", "paper", "accent"]),
        z.strictObject({
          fg: rgb.optional(),
          signal: rgb.optional(),
          muted: rgb.optional(),
        }),
      )
      .optional(),
    fontFiles: z
      .array(
        z.strictObject({
          family: fontFamily,
          file: assetPath.refine(
            (path) => /\.woff2$/i.test(path),
            "Usa WOFF2 local.",
          ),
          weight: z
            .string()
            .regex(/^(?:[1-9]00|1000)(?: (?:[1-9]00|1000))?$/)
            .refine((value) => {
              const [first, end] = value.split(" ").map(Number);
              return end === undefined || (first !== undefined && first < end);
            }),
          license: text,
        }),
      )
      .optional(),
    logos: z.array(
      z.strictObject({
        variant: slug,
        file: assetPath.refine(
          (path) => /\.(?:jpe?g|png|webp|svg|avif)$/i.test(path),
          "Usa un archivo de imagen.",
        ),
        alt: text,
        onContrast: z.enum(["paper", "white"]).optional(),
      }),
    ),
    iconography: text,
    artDirection: text,
    photography: text,
    motion: text,
    audio: text,
    restrictions: z.array(text).min(1),
    references: z.array(text),
    callsToAction: z.array(text),
  })
  .superRefine((brand, ctx) => {
    if (
      new Set(brand.logos.map((logo) => logo.variant)).size !==
      brand.logos.length
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["logos"],
        message: "Las variantes deben ser únicas.",
      });
    }
    for (const role of ["displayFont", "monoFont"] as const) {
      const family = brand.tokens[role];
      if (
        !(fontNames as readonly string[]).includes(family) &&
        !brand.fontFiles?.some((font) => font.family === family)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["tokens", role],
          message: "Declara los archivos locales de esta familia.",
        });
      }
    }
  });

const extensionByKind = {
  image: ["jpg", "jpeg", "png", "webp", "svg", "avif"],
  video: ["mp4", "webm", "mov"],
  audio: ["mp3", "wav", "m4a", "aac", "flac", "ogg"],
} as const;

export const assetSchema = z
  .strictObject({
    id: slug,
    kind: z.enum(["image", "video", "audio"]),
    file: assetPath,
    provenance: z.strictObject({
      provider: z.enum(providers),
      source: text,
      license: text,
      sha256: z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .optional(),
      model: text.optional(),
      prompt: text.optional(),
      parameters: z
        .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
        .optional(),
      generation: z
        .strictObject({
          jobId: z.uuid(),
          sha256: z.string().regex(/^[a-f0-9]{64}$/),
          review: z.literal("approved"),
          confirmedCredits: z
            .string()
            .regex(/^\d+(?:\.\d{1,6})?$/)
            .nullable(),
          creditConfirmation: z.literal("operator-receipt").optional(),
        })
        .optional(),
    }),
  })
  .superRefine((asset, ctx) => {
    if (
      asset.provenance.generation &&
      (asset.provenance.provider !== "higgsfield" || asset.kind === "audio")
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["provenance", "generation"],
        message:
          "La revisión generativa se puede registrar en imágenes o videos de Higgsfield.",
      });
    }
    const { provider, generation, sha256 } = asset.provenance;
    if (provider === "higgsfield" && !generation)
      ctx.addIssue({
        code: "custom",
        path: ["provenance", "generation"],
        message: "Falta la revisión Higgsfield vinculada al archivo.",
      });
    if (generation && sha256 && sha256 !== generation.sha256)
      ctx.addIssue({
        code: "custom",
        path: ["provenance", "sha256"],
        message: "Las huellas SHA-256 deben coincidir.",
      });
    const extension = asset.file.split(".").at(-1)?.toLowerCase();
    if (
      !(extensionByKind[asset.kind] as readonly string[]).includes(
        extension ?? "",
      )
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["file"],
        message: "La extensión debe corresponder al tipo de recurso.",
      });
    }
  });

export const sceneSchema = z.strictObject({
  id: slug,
  kind: z.enum(sceneKinds),
  durationFrames: duration,
  theme: z.enum(["ink", "paper", "accent"]),
  label: text.optional(),
  headline: z.array(text.max(100)).min(1).max(3),
  copy: text.max(240).optional(),
  assetIds: z.array(slug).max(1),
  display: z.enum(["phone", "browser", "desktop", "cube"]).optional(),
  metrics: z
    .array(
      z.strictObject({
        label: text.max(34),
        value: z.number().int().min(0).max(100),
        unit: text.max(8).optional(),
      }),
    )
    .min(1)
    .max(4)
    .optional(),
  transition: z
    .strictObject({ type: z.enum(transitions), durationFrames: duration })
    .optional(),
});

const audioTrack = z.strictObject({
  assetId: slug,
  fromFrame: frame,
  durationFrames: duration,
  trimBefore: frame.optional(),
  volume: z.number().min(0).max(1),
});

const storyboardEntry = z.strictObject({
  sceneId: slug,
  intent: text,
  visual: text,
  movement: text,
  sound: text,
});

export const productionSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    id: slug,
    title: text,
    brandId: slug,
    template: z.enum(templateNames).optional(),
    objective: text,
    audience: text,
    message: text,
    platform: z.enum([
      "instagram",
      "tiktok",
      "youtube",
      "website",
      "internal",
      "multi",
    ]),
    format: z.enum(formatNames),
    resolution: z.strictObject({ width: duration, height: duration }),
    fps: z.union([
      z.literal(frameRates[0]),
      z.literal(frameRates[1]),
      z.literal(frameRates[2]),
      z.literal(frameRates[3]),
    ]),
    durationFrames: duration,
    creativeDirection: text,
    references: z.array(text),
    storyboard: z.array(storyboardEntry).min(1),
    scenes: z.array(sceneSchema).min(1),
    assets: z.array(assetSchema),
    audio: z.array(audioTrack),
    narration: z
      .strictObject({ script: text, track: audioTrack.optional() })
      .nullable(),
    captions: z.array(
      z.strictObject({
        startFrame: frame,
        endFrame: duration,
        text: text.max(120),
      }),
    ),
    budget: z.strictObject({ currency: z.literal("USD"), maxCents: frame }),
    restrictions: z.array(text).min(1),
    acceptanceCriteria: z.array(text).min(1),
    state: z.enum(["draft", "preview", "approved", "delivered"]),
    safeArea: z
      .strictObject({ top: frame, right: frame, bottom: frame, left: frame })
      .optional(),
  })
  .superRefine((production, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });
    const {
      fps,
      scenes,
      assets,
      storyboard,
      durationFrames,
      resolution,
      format,
    } = production;
    const preset = formats[format];
    if (
      preset.width !== resolution.width ||
      preset.height !== resolution.height
    )
      issue(["resolution"], "La resolución debe coincidir con el preset.");
    if (
      production.safeArea &&
      (production.safeArea.left + production.safeArea.right >=
        resolution.width ||
        production.safeArea.top + production.safeArea.bottom >=
          resolution.height)
    )
      issue(["safeArea"], "Los márgenes deben dejar área visible.");

    const unique = (ids: string[], path: string) => {
      if (new Set(ids).size !== ids.length)
        issue([path], "Los identificadores deben ser únicos.");
    };
    unique(
      scenes.map((scene) => scene.id),
      "scenes",
    );
    unique(
      assets.map((asset) => asset.id),
      "assets",
    );
    unique(
      assets.map((asset) => asset.file.toLowerCase()),
      "assets",
    );

    const byAsset = new Map(assets.map((asset) => [asset.id, asset]));
    if (
      storyboard.length !== scenes.length ||
      storyboard.some((beat, index) => beat.sceneId !== scenes[index]?.id)
    ) {
      issue(
        ["storyboard"],
        "Incluye una entrada por escena y conserva su orden.",
      );
    }

    let total = 0;
    let incoming = 0;
    scenes.forEach((scene, index) => {
      if (
        scene.display === "cube" &&
        (scene.kind !== "product" || scene.assetIds.length)
      )
        issue(
          ["scenes", index, "display"],
          "El cubo se usa en producto, sin recurso visual adjunto.",
        );
      const next = scenes[index + 1];
      const overlap = scene.transition?.durationFrames ?? 0;
      if (
        overlap > 0 &&
        (!next ||
          overlap >= next.durationFrames ||
          overlap + incoming >= scene.durationFrames)
      ) {
        issue(
          ["scenes", index, "transition"],
          "El solapamiento debe dejar fotogramas propios entre transiciones y tener una escena siguiente.",
        );
      }
      total += scene.durationFrames - overlap;
      incoming = overlap;
      scene.assetIds.forEach((id, assetIndex) => {
        const asset = byAsset.get(id);
        if (
          !asset ||
          asset.kind === "audio" ||
          (scene.kind === "logo" && asset.kind !== "image")
        ) {
          issue(
            ["scenes", index, "assetIds", assetIndex],
            "Referencia un recurso visual local válido para esta escena.",
          );
        }
      });
    });
    if (total !== durationFrames)
      issue(
        ["durationFrames"],
        `La suma de las escenas menos sus solapamientos es ${total}.`,
      );
    if (durationFrames / fps > 3600)
      issue(["durationFrames"], "La duración máxima es una hora.");

    const validateTrack = (
      track: z.infer<typeof audioTrack>,
      path: (string | number)[],
    ) => {
      if (byAsset.get(track.assetId)?.kind !== "audio")
        issue([...path, "assetId"], "Referencia un recurso de audio.");
      if (track.fromFrame + track.durationFrames > durationFrames)
        issue(path, "La pista excede la duración de la producción.");
    };
    production.audio.forEach((track, index) =>
      validateTrack(track, ["audio", index]),
    );
    if (production.narration?.track)
      validateTrack(production.narration.track, ["narration", "track"]);
    let previousEnd = 0;
    production.captions.forEach((cue, index) => {
      if (
        cue.startFrame < previousEnd ||
        cue.endFrame <= cue.startFrame ||
        cue.endFrame > durationFrames
      ) {
        issue(
          ["captions", index],
          "Los subtítulos deben ser ordenados, no superpuestos y estar dentro de la producción.",
        );
      }
      previousEnd = cue.endFrame;
    });
  });

export type Brand = z.infer<typeof brandSchema>;
export type Asset = z.infer<typeof assetSchema>;
export type Production = z.infer<typeof productionSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type AudioTrack = z.infer<typeof audioTrack>;
export type TemplateName = (typeof templateNames)[number];
export type TransitionName = (typeof transitions)[number];

export const productionPropsSchema = z
  .strictObject({
    production: productionSchema,
    brand: brandSchema,
    sceneId: slug.optional(),
  })
  .superRefine(({ production, brand, sceneId }, ctx) => {
    if (production.brandId !== brand.id)
      ctx.addIssue({
        code: "custom",
        path: ["brand", "id"],
        message: "El kit no corresponde a la marca de la producción.",
      });
    if (sceneId && !production.scenes.some((scene) => scene.id === sceneId))
      ctx.addIssue({
        code: "custom",
        path: ["sceneId"],
        message: "Escena desconocida.",
      });
  });

export type ProductionProps = z.infer<typeof productionPropsSchema>;
