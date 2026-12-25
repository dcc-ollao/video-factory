import { randomUUID } from "node:crypto";
import {
  closeSync,
  constants,
  copyFileSync,
  createWriteStream,
  existsSync,
  fsyncSync,
  linkSync,
  lstatSync,
  openSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { z } from "zod";
import { assetSchema, productionSchema } from "../../src/contracts/schemas";
import { capture } from "../../scripts/processes";
import { readProduction } from "../../scripts/registry";
import { createProductionAssetDirectory, localFileDigest } from "../local";
import type { HiggsfieldCli } from "./cli";
import {
  atomicJson,
  lockDirectory,
  mediaSchema,
  realDirectory,
  syncDirectory,
  type Attempt,
  type Ledger,
  type Media,
} from "./ledger";
import { credits, digest } from "./units";
import { knownJob, ownAttempt } from "./workflow";

const maxSize = 512 * 1024 * 1024;
const allowedFormats = "png_pipe,jpeg_pipe,webp_pipe,mov,mp4,m4a,3gp,3g2,mj2";
const probeSchema = z.object({
  streams: z.array(
    z.object({
      codec_type: z.string(),
      codec_name: z.string().optional(),
      width: z.number().int().positive().optional(),
      height: z.number().int().positive().optional(),
      duration: z.string().optional(),
    }),
  ),
  format: z.object({
    format_name: z.string(),
    tags: z.object({ major_brand: z.string().optional() }).optional(),
  }),
});
type Download = (url: URL, destination: string) => Promise<void>;

export function artifactUrl(raw: string) {
  const url = URL.parse(raw);
  if (
    !url ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !(
      url.hostname === "cdn.higgsfield.ai" ||
      url.hostname === "images.higgs.ai" ||
      /^[a-z0-9-]+\.cloudfront\.net$/.test(url.hostname)
    )
  )
    throw new Error(
      "La URL del resultado no corresponde a un CDN HTTPS admitido.",
    );
  return url;
}

async function downloadArtifact(url: URL, destination: string) {
  try {
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(120_000),
    });
    if (
      !response.ok ||
      !response.body ||
      Number(response.headers.get("content-length")) > maxSize
    )
      throw new Error("Respuesta de descarga incompatible.");
    let bytes = 0;
    const limit = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        bytes += chunk.length;
        if (bytes > maxSize)
          callback(new Error("Tamaño de respuesta excedido."));
        else callback(null, chunk);
      },
    });
    await pipeline(
      Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]),
      limit,
      createWriteStream(destination, { flags: "wx", mode: 0o600 }),
    );
  } catch {
    throw new Error(
      "No se pudo descargar el resultado Higgsfield; comprueba su disponibilidad y tamaño.",
    );
  }
}

function assertFile(path: string) {
  const file = lstatSync(path);
  if (
    !file.isFile() ||
    realpathSync(path) !== resolve(path) ||
    !file.size ||
    file.size > maxSize
  )
    throw new Error(
      "El resultado debe ser un archivo local regular de hasta 512 MiB.",
    );
  return file.size;
}

function inspectMedia(path: string, kind: "image" | "video"): Media {
  const bytes = assertFile(path);
  const restrictions = [
    "-protocol_whitelist",
    "file",
    "-format_whitelist",
    allowedFormats,
  ];
  try {
    const probe = capture("ffprobe", [
      "-v",
      "error",
      ...restrictions,
      "-show_entries",
      "stream=codec_name,codec_type,width,height,duration:format=format_name:format_tags=major_brand",
      "-of",
      "json",
      path,
    ]);
    const { streams, format } = probeSchema.parse(JSON.parse(probe.stdout));
    const videos = streams.filter(({ codec_type }) => codec_type === "video");
    const video = videos[0];
    if (videos.length !== 1 || !video?.width || !video.height)
      throw new Error("Se requiere un stream visual.");
    const { width, height, codec_name: codec } = video;
    const imageFormats = {
      png_pipe: ["png", "png"],
      jpeg_pipe: ["mjpeg", "jpg"],
      webp_pipe: ["webp", "webp"],
    } as const;
    const img =
      kind === "image" && Object.hasOwn(imageFormats, format.format_name)
        ? imageFormats[format.format_name as keyof typeof imageFormats]
        : undefined;
    const videoIsMp4 =
      kind === "video" &&
      format.format_name.split(",").includes("mp4") &&
      Boolean(format.tags?.major_brand?.trim()) &&
      format.tags?.major_brand?.trim() !== "qt" &&
      codec === "h264";
    let extension: Media["extension"];
    let seconds: number | undefined;
    if (img && codec === img[0]) extension = img[1];
    else if (videoIsMp4 && Number(video.duration) > 0) {
      extension = "mp4";
      seconds = Number(video.duration);
    } else throw new Error("Códec o contenedor incompatible.");
    capture("ffmpeg", [
      "-v",
      "error",
      "-xerror",
      ...restrictions,
      "-i",
      path,
      "-map",
      "0:v:0",
      "-an",
      "-f",
      "null",
      "-",
    ]);
    return mediaSchema.parse({
      extension,
      width,
      height,
      seconds,
      bytes,
      sha256: localFileDigest(path),
    });
  } catch {
    throw new Error(
      "El resultado no se pudo decodificar como PNG, JPEG, WebP o MP4 H.264 del tipo esperado.",
    );
  }
}

function privateFolder(production: string) {
  return realDirectory(join("productions", production, "higgsfield-private"));
}

function reviewPath(attempt: Attempt, media: Media) {
  return join(
    realDirectory(join(privateFolder(attempt.production), "review")),
    attempt.id + "." + media.extension,
  );
}

function verifyBytes(path: string, media: Media) {
  if (
    assertFile(path) !== media.bytes ||
    localFileDigest(path) !== media.sha256
  )
    throw new Error(
      "El archivo no coincide con los bytes verificados para revisión.",
    );
}

function retainAsset(
  source: string,
  destination: string,
  directory: string,
  media: Media,
) {
  if (existsSync(destination)) {
    verifyBytes(destination, media);
    return;
  }
  const pending = join(directory, ".vf-" + randomUUID() + ".tmp");
  try {
    copyFileSync(source, pending, constants.COPYFILE_EXCL);
    verifyBytes(pending, media);
    const fd = openSync(pending, "r+");
    try {
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    // Un enlace local publica el archivo completo y nunca reemplaza el destino.
    linkSync(pending, destination);
    syncDirectory(directory);
  } finally {
    rmSync(pending, { force: true });
  }
}

export function createMediaWorkflow(
  cli: HiggsfieldCli,
  ledger: Ledger,
  download: Download = downloadArtifact,
) {
  return {
    async stage(production: string, id: string) {
      const workspace = cli.workspace();
      return ledger.locked(workspace.key, async (state, save) => {
        const attempt = ownAttempt(state, production, id);
        const submission = knownJob(attempt);
        if (attempt.media) {
          const file = reviewPath(attempt, attempt.media);
          verifyBytes(file, attempt.media);
          return { file, ...attempt.media };
        }
        const job = cli.job(workspace.id, submission.jobId);
        const model = job.job_type ?? job.job_set_type;
        if (model && model !== attempt.request.model)
          throw new Error(
            "El modelo del trabajo no coincide con la solicitud.",
          );
        if (job.status !== "completed" || !job.result_url)
          throw new Error("El trabajo aún no tiene un resultado descargable.");
        const url = artifactUrl(job.result_url);
        const folder = realDirectory(join(privateFolder(production), "review"));
        const pending = join(folder, ".download-" + randomUUID());
        try {
          await download(url, pending);
          const media = inspectMedia(pending, attempt.request.kind);
          const file = reviewPath(attempt, media);
          retainAsset(pending, file, folder, media);
          submission.status = job.status;
          attempt.media = media;
          save();
          return { file, ...media };
        } finally {
          rmSync(pending, { force: true });
        }
      });
    },

    async review(
      production: string,
      id: string,
      input: {
        decision: "approved" | "rejected";
        by: string;
        notes: string;
        sha256: string;
      },
    ) {
      const workspace = cli.workspace();
      return ledger.locked(workspace.key, (state, save) => {
        const attempt = ownAttempt(state, production, id);
        if (!attempt.media || attempt.media.sha256 !== input.sha256)
          throw new Error(
            "Revisa el archivo descargado y usa su SHA-256 exacto.",
          );
        if (attempt.review)
          throw new Error("Ya se registró una decisión para esta descarga.");
        verifyBytes(reviewPath(attempt, attempt.media), attempt.media);
        attempt.review = { ...input, at: new Date().toISOString() };
        save();
        return { attempt: id, decision: input.decision, sha256: input.sha256 };
      });
    },

    async import(productionId: string, id: string, attach = false) {
      const workspace = cli.workspace();
      return ledger.locked(workspace.key, (state) => {
        const attempt = ownAttempt(state, productionId, id);
        const submission = knownJob(attempt);
        const { media, review, request } = attempt;
        if (
          !media ||
          review?.decision !== "approved" ||
          review.sha256 !== media.sha256
        )
          throw new Error("Solo se importa una descarga revisada y aprobada.");
        readProduction(productionId);
        const privatePath = privateFolder(productionId);
        return lockDirectory(
          join(privatePath, "manifest.lock"),
          "Otra importación está actualizando el manifest.",
          () => {
            const source = reviewPath(attempt, media);
            verifyBytes(source, media);
            const name =
              request.assetId + "-" + submission.jobId + "." + media.extension;
            const file = "higgsfield/" + name;
            const asset = assetSchema.parse({
              id: request.assetId,
              kind: request.kind,
              file,
              provenance: {
                provider: "higgsfield",
                source: "Higgsfield CLI, trabajo " + submission.jobId,
                license: request.license,
                model: request.model,
                generation: {
                  jobId: submission.jobId,
                  sha256: media.sha256,
                  review: review.decision,
                  confirmedCredits: attempt.confirmed
                    ? credits(attempt.confirmed.units)
                    : null,
                  creditConfirmation: attempt.confirmed?.source,
                },
              },
            });
            const production = readProduction(productionId);
            const current = digest(production);
            const scene = production.scenes.find(
              (item) => item.id === request.sceneId,
            );
            if (!scene)
              throw new Error(
                "La escena del recurso ya no existe en el manifest.",
              );
            const index = production.assets.findIndex(
              (item) => item.id === asset.id,
            );
            const existing = production.assets[index];
            if (
              existing &&
              (existing.file !== asset.file ||
                existing.provenance.generation?.jobId !== submission.jobId ||
                existing.provenance.generation.sha256 !== media.sha256)
            )
              throw new Error(
                "El ID de recurso ya pertenece a otro archivo del manifest.",
              );
            if (attach) {
              if (scene.assetIds.some((assetId) => assetId !== asset.id))
                throw new Error(
                  "La escena ya tiene un recurso. Decide el reemplazo en el manifest.",
                );
              if (
                media.seconds &&
                media.seconds < scene.durationFrames / production.fps
              )
                throw new Error(
                  "El video es más corto que la escena. Revisa el montaje antes de asociarlo.",
                );
              scene.assetIds = [asset.id];
            }
            const storedAsset = existing
              ? {
                  ...existing,
                  provenance: {
                    ...existing.provenance,
                    generation: asset.provenance.generation,
                  },
                }
              : asset;
            if (existing) production.assets[index] = storedAsset;
            else production.assets.push(storedAsset);
            const updated = productionSchema.parse(production);
            const directory = realDirectory(
              join(createProductionAssetDirectory(productionId), "higgsfield"),
            );
            retainAsset(source, join(directory, name), directory, media);
            const provenanceFile = "higgsfield-private/" + file + ".json";
            atomicJson(join(privatePath, file + ".json"), {
              version: 1,
              workspace: workspace.key,
              attempt,
              file,
              asset: storedAsset,
            });
            if (current !== digest(updated))
              atomicJson(
                join("productions", productionId, "manifest.json"),
                updated,
              );
            return {
              sceneId: request.sceneId,
              asset: storedAsset,
              attached: scene.assetIds.includes(asset.id),
              provenanceFile,
            };
          },
        );
      });
    },
  };
}
