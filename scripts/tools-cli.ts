import { existsSync, copyFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { localProvider, productionAssetDirectory } from "../providers/local";
import { slug } from "../src/contracts/schemas";
import { boardStatus } from "./board";
import { cached } from "./cache";
import { assetPath, ff } from "./edit";
import { composeScreen, matte, hyperframesPaths } from "./native";
import { capture, run } from "./processes";
import { readProduction } from "./registry";
import { describeFile, withRun } from "./runs";
import { queue } from "./workers";

const required = z.string().trim().min(1);
async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      asset: { type: "string" },
      from: { type: "string" },
      license: { type: "string" },
      worker: { type: "string" },
      start: { type: "string" },
      frames: { type: "string" },
      render: { type: "boolean" },
    },
  });
  const [action, production, ...extra] = positionals;
  if (extra.length) throw new Error("Argumentos inesperados.");
  if (action === "doctor") {
    const { cli, browser } = hyperframesPaths();
    const ffmpeg = capture("ffmpeg", ["-version"]).stdout.split("\n")[0];
    const ffprobe = capture("ffprobe", ["-version"]).stdout.split("\n")[0];
    const node = process.versions.node.split(".").map(Number);
    const compatible =
      (node[0] === 20 && node[1]! >= 19) ||
      (node[0] === 22 && node[1]! >= 13) ||
      node[0]! >= 24;
    console.log(
      JSON.stringify(
        {
          node: process.version,
          compatible,
          ffmpeg,
          ffprobe,
          remotion: existsSync("node_modules/@remotion/cli/remotion-cli.js"),
          whisper:
            existsSync(
              process.env.VF_WHISPER_BIN ?? ".cache/vf-tools/whisper-cli",
            ) &&
            existsSync(
              process.env.VF_WHISPER_MODEL ?? ".cache/vf-tools/ggml-base.bin",
            ),
          openscreen: existsSync(
            process.env.VF_OPENSCREEN_APP ?? ".cache/vf-tools/Openscreen.app",
          ),
          hyperframes: existsSync(cli) && existsSync(browser ?? ""),
          externalCredits: 0,
        },
        null,
        2,
      ),
    );
    if (
      !compatible ||
      !existsSync("node_modules/@remotion/cli/remotion-cli.js")
    )
      process.exitCode = 1;
    return;
  }
  const id = slug.parse(production);
  if (action === "plan" || action === "work" || action === "collect")
    return queue(id, action, slug.parse(values.worker ?? "local"));
  if (action === "changes") {
    const state = boardStatus(id);
    const previous = state.versions.at(
      state.panels.some((s) => s.status === "stale") ? -1 : -2,
    );
    const ranges = state.panels
      .filter((s) => previous?.scenes.find((t) => t.id === s.id)?.key !== s.key)
      .map((s) => ({ scene: s.id, start: s.start, end: s.end }));
    console.log(JSON.stringify({ ranges }));
    if (values.render)
      for (const r of ranges) {
        for (const mode of ["render", "qa"])
          run(process.execPath, [
            "--import",
            "tsx",
            "scripts/production.ts",
            mode,
            id,
            "--frames",
            r.start + "-" + r.end,
          ]);
      }
    return;
  }
  if (action === "reuse") {
    const source = readProduction(slug.parse(values.from));
    const media = source.assets.find((a) => a.id === slug.parse(values.asset));
    if (!media || source.id === id || media.provenance.provider !== "local")
      throw new Error(
        "Se requiere un original local autorizado de otra producción.",
      );
    await withRun(id, "import", false, (p, trace) => {
      if (p.assets.some((a) => a.id === media.id))
        throw new Error("ID ocupado.");
      const imported = localProvider.import(p, {
        id: media.id,
        input: join(productionAssetDirectory(source.id), media.file),
        kind: media.kind,
        source: source.id + "/" + media.id + " · " + media.provenance.source,
        license: required.parse(values.license),
      });
      trace.artifact = describeFile(
        join(productionAssetDirectory(id), imported.file),
      );
      console.log(JSON.stringify(imported, null, 2));
    });
    return;
  }
  const mode = z.enum(["score", "screen", "matte", "asset"]).parse(action);
  return withRun(id, mode, false, async (p, trace, folder) => {
    if (mode === "score") {
      const path = join(folder, "score.mp3");
      run(process.execPath, [
        "scripts/generate-score.mjs",
        path,
        String(p.durationFrames / p.fps),
      ]);
      trace.artifact = describeFile(path);
    } else if (mode === "asset") {
      const path = assetPath(p, slug.parse(values.asset), ["image"]);
      const image = cached(
        "asset",
        "png",
        {
          sha: describeFile(path).sha256,
          scale: 720,
          ffmpeg: capture("ffmpeg", ["-version"]).stdout.split("\n")[0],
        },
        (temp) =>
          ff([
            "-protocol_whitelist",
            "file",
            "-i",
            path,
            "-vf",
            "scale='min(iw,720)':-2",
            "-frames:v",
            "1",
            "-update",
            "1",
            temp,
          ]),
      );
      const target = join(folder, "image.png");
      copyFileSync(image.path, target);
      trace.artifact = describeFile(target);
      trace.parameters = { hit: image.hit, key: image.key };
    } else {
      const input = values.asset
        ? assetPath(p, slug.parse(values.asset), ["video"])
        : resolve("output", id + ".mp4");
      trace.inputSha256 = describeFile(input).sha256;
      const { file, ...details } =
        mode === "screen"
          ? await composeScreen(input, folder, p.fps)
          : await matte(
              input,
              folder,
              p.fps,
              z.coerce
                .number()
                .int()
                .nonnegative()
                .parse(values.start ?? 0),
              z.coerce
                .number()
                .int()
                .min(1)
                .max(300)
                .parse(values.frames ?? p.fps),
            );
      if (describeFile(input).sha256 !== trace.inputSha256)
        throw new Error("La fuente cambió.");
      trace.artifact = describeFile(file);
      trace.parameters = details;
    }
    console.log(
      JSON.stringify({ file: trace.artifact.path, ...trace.parameters }),
    );
  });
}
main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
});
