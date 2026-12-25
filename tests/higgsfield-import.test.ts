import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  artifactUrl,
  createMediaWorkflow,
} from "../providers/higgsfield/media";
import { localFileDigest } from "../providers/local";
import { capture } from "../scripts/processes";
import {
  createProduction,
  readBrand,
  readProduction,
} from "../scripts/registry";
import { instantiateTemplate } from "../templates/catalog";
import {
  cleanFixture,
  fakeJob,
  fakeWorkspaceKey,
  fixturePlan,
  mockCli,
  tempRoot,
} from "./fixtures/higgsfield";

let root: string;
let id: string;
beforeEach(() => {
  root = tempRoot();
  id = "vf-smoke-hf-" + randomUUID().slice(0, 8);
  createProduction(
    instantiateTemplate({
      id,
      template: "product-demo",
      brand: readBrand("video-factory"),
      format: "feed",
      fps: 24,
    }),
  );
});
afterEach(() => {
  for (const parent of [join("public", "productions"), "productions"]) {
    const folder = join(parent, id);
    if (existsSync(folder)) cleanFixture(folder, parent);
  }
  cleanFixture(root, dirname(root));
});

function writeFixture(kind: "image" | "video", source: string) {
  capture("ffmpeg", [
    "-v",
    "error",
    "-y",
    "-f",
    "lavfi",
    "-i",
    kind === "image" ? "testsrc=size=120x168" : "testsrc2=size=120x168:rate=24",
    ...(kind === "image"
      ? ["-frames:v", "1", "-update", "1"]
      : ["-t", "6", "-c:v", "libx264", "-pix_fmt", "yuv420p"]),
    source,
  ]);
}

async function setup(kind: "image" | "video", valid = true) {
  const source = join(root, kind === "image" ? "fixture.png" : "fixture.mp4");
  if (valid) writeFixture(kind, source);
  else writeFileSync(source, "<html>El enlace expiró.</html>");
  const mock = mockCli(root, {
    create: () => [fakeJob],
    job: () => ({
      id: fakeJob,
      job_type: kind === "image" ? "z_image" : "fixture_video",
      status: "completed",
      result_url:
        "https://cdn.higgsfield.ai/sample?private-fixture-ticket=redact",
    }),
  });
  let downloads = 0;
  const media = createMediaWorkflow(
    mock.cli,
    mock.ledger,
    async (_url, destination) => {
      downloads++;
      copyFileSync(source, destination);
    },
  );
  const plan = fixturePlan(id, kind);
  const approval = await mock.approve(plan);
  const { attempt } = await mock.workflow.submit(plan, "fondo", approval);
  return { ...mock, attempt, media, source, downloads: () => downloads };
}

describe("procedencia e importación Higgsfield", () => {
  it("valida y registra los bytes exactos, conserva procedencia privada y admite una imagen en el manifest", async () => {
    const mock = await setup("image");
    await expect(mock.media.import(id, mock.attempt)).rejects.toThrow(
      /aprobada/,
    );
    const staged = await mock.media.stage(id, mock.attempt);
    expect(staged).toMatchObject({
      extension: "png",
      sha256: localFileDigest(mock.source),
      width: 120,
      height: 168,
    });
    await expect(mock.media.import(id, mock.attempt)).rejects.toThrow(
      /aprobada/,
    );
    await expect(
      mock.media.review(id, mock.attempt, {
        decision: "approved",
        by: "Revisión fixture",
        notes: "Composición aprobada",
        sha256: "f".repeat(64),
      }),
    ).rejects.toThrow(/SHA-256/);
    await mock.media.review(id, mock.attempt, {
      decision: "approved",
      by: "Revisión fixture",
      notes: "Composición aprobada",
      sha256: staged.sha256,
    });
    const expected = await mock.media.import(id, mock.attempt);
    const manifest = readProduction(id);
    expect(manifest.scenes[0]?.assetIds).toEqual([]);
    expect(manifest.assets).toEqual([expected.asset]);
    expect(expected).toMatchObject({
      attached: false,
      sceneId: "demo",
      asset: {
        kind: "image",
        provenance: {
          provider: "higgsfield",
          model: "z_image",
          generation: {
            jobId: fakeJob,
            sha256: staged.sha256,
            review: "approved",
            confirmedCredits: null,
          },
        },
      },
    });
    const privateRecord = JSON.parse(
      readFileSync(join("productions", id, expected.provenanceFile), "utf8"),
    );
    expect(privateRecord).toMatchObject({
      workspace: fakeWorkspaceKey,
      attempt: {
        request: {
          prompt: "Public fixture prompt",
          references: [],
          license: "Fixture local",
        },
        effective: { aspect_ratio: "16:9" },
        submission: { jobId: fakeJob },
        review: { decision: "approved", sha256: staged.sha256 },
        confirmed: null,
      },
    });
    expect(JSON.stringify(manifest)).not.toMatch(
      /Public fixture prompt|private-fixture-ticket/,
    );
    expect(JSON.stringify(privateRecord)).not.toContain(
      "private-fixture-ticket",
    );
    await expect(mock.media.import(id, mock.attempt)).resolves.toEqual(
      expected,
    );
    await mock.media.import(id, mock.attempt, true);
    expect(readProduction(id).scenes[0]?.assetIds).toEqual(["fondo"]);
    expect(mock.downloads()).toBe(1);
    writeFileSync(
      join("public", "productions", id, expected.asset.file),
      "changed",
    );
    expect(() => readProduction(id)).toThrow(/cambió después de su revisión/);
  });

  it("rechaza descargas inválidas, rutas no admitidas y archivos cambiados después de revisión", async () => {
    expect(() => artifactUrl("https://127.0.0.1/secret")).toThrow(/CDN HTTPS/);
    expect(() =>
      artifactUrl("https://cdn.higgsfield.ai.ejemplo.invalid/"),
    ).toThrow(/CDN HTTPS/);
    expect(() => artifactUrl("http://cdn.higgsfield.ai/media")).toThrow(
      /CDN HTTPS/,
    );
    const invalid = await setup("image", false);
    await expect(invalid.media.stage(id, invalid.attempt)).rejects.toThrow(
      /decodificar/,
    );
    expect(readProduction(id).assets).toHaveLength(0);
    writeFixture("image", invalid.source);
    const staged = await invalid.media.stage(id, invalid.attempt);
    await invalid.media.review(id, invalid.attempt, {
      decision: "rejected",
      by: "Revisión fixture",
      notes: "Contenido fuera del brief",
      sha256: staged.sha256,
    });
    await expect(invalid.media.import(id, invalid.attempt)).rejects.toThrow(
      /aprobada/,
    );
  });

  it("admite un MP4 aprobado y conserva los parámetros efectivos del video", async () => {
    const mock = await setup("video");
    const staged = await mock.media.stage(id, mock.attempt);
    expect(staged).toMatchObject({
      extension: "mp4",
      seconds: 6,
      width: 120,
      height: 168,
    });
    await mock.media.review(id, mock.attempt, {
      decision: "approved",
      by: "Revisión fixture",
      notes: "Prueba sintética",
      sha256: staged.sha256,
    });
    writeFileSync(staged.file, "changed");
    await expect(mock.media.import(id, mock.attempt, true)).rejects.toThrow(
      /bytes verificados/,
    );
    copyFileSync(mock.source, staged.file);
    const imported = await mock.media.import(id, mock.attempt, true);
    expect(readProduction(id).assets).toEqual([imported.asset]);
    expect(readProduction(id).scenes[0]?.assetIds).toEqual(["fondo"]);
    const provenance = JSON.parse(
      readFileSync(join("productions", id, imported.provenanceFile), "utf8"),
    );
    expect(provenance.attempt.effective).toMatchObject({
      aspect_ratio: "16:9",
      duration: 5,
      generate_audio: false,
    });

    if (process.env.VIDEO_FACTORY_HIGGSFIELD_REPLAY === "1") {
      const render = spawnSync(
        process.execPath,
        [
          "--import",
          "tsx",
          "scripts/production.ts",
          "render",
          id,
          "--scene",
          "demo",
          "--frames",
          "16-24",
          "--concurrency",
          "2",
        ],
        {
          cwd: resolve("."),
          windowsHide: true,
          encoding: "utf8",
          timeout: 90_000,
          env: {
            ...Object.fromEntries(
              Object.entries(process.env).filter(
                ([key]) => !/^HIGGSFIELD_/i.test(key),
              ),
            ),
            PATH: (process.env.PATH ?? "")
              .split(delimiter)
              .filter((directory) => !/[/\\]npm[/\\]?$/i.test(directory))
              .join(delimiter),
            VIDEO_FACTORY_HIGGSFIELD_BIN: join(root, "inexistente.exe"),
          },
        },
      );
      expect(render.error).toBeUndefined();
      expect(render.status, render.stderr).toBe(0);
      const file = join("output", id + "--demo--frames-16-24.mp4");
      expect(existsSync(file), render.stdout).toBe(true);
      const probe = capture("ffprobe", [
        "-v",
        "error",
        "-count_frames",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=codec_name,width,height,nb_read_frames",
        "-of",
        "json",
        file,
      ]);
      expect(JSON.parse(probe.stdout)).toMatchObject({
        streams: [
          {
            codec_name: "h264",
            width: 1080,
            height: 1350,
            nb_read_frames: "9",
          },
        ],
      });
      console.log(
        "Replay local con fixture MP4 revisado y CLI no disponible\n" +
          render.stdout.trim(),
      );
    }
  }, 120_000);
});
