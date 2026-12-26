import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { atomicJson, realDirectory } from "../providers/higgsfield/ledger";
import { digest } from "../providers/higgsfield/units";
import { localFileDigest } from "../providers/local";
import { slug } from "../src/contracts/schemas";
import {
  assetPath,
  editSchema,
  exportEdit,
  lengthOf,
  probe,
  propose,
  proxy,
  renderEdit,
  transcribe,
} from "./edit";
import { describeFile, withRun } from "./runs";
const name = z.string().trim().min(1).max(500);
const approval = z.strictObject({
  key: z.string(),
  by: name,
  evidence: name,
  at: z.iso.datetime(),
});
async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      language: { type: "string", default: "es" },
      silences: { type: "boolean" },
      "skip-text": { type: "boolean" },
      by: { type: "string" },
      evidence: { type: "string" },
      key: { type: "string" },
    },
  });
  const action = z
    .enum(["proxy", "transcribe", "prepare", "inspect", "approve", "render"])
    .parse(positionals[0]);
  const id = slug.parse(positionals[1]),
    source = slug.parse(positionals[2]);
  if (positionals.length !== 3)
    throw new Error("Uso: production:edit -- ACCIÓN ID RECURSO");
  const root = realDirectory(join("output", "edits", id, source));
  const draft = join(root, "plan.json");
  await withRun(
    id,
    action === "transcribe" || action === "proxy" ? action : "edit",
    false,
    (p, trace, folder) => {
      const file = assetPath(
        p,
        source,
        action === "transcribe" ? ["audio", "video"] : ["video"],
      );
      trace.parameters = { source, action };
      if (action === "proxy" || action === "transcribe") {
        const result =
          action === "proxy"
            ? proxy(file)
            : transcribe(file, values.language, p.fps);
        trace.parameters.hit = result.hit;
        trace.artifact = describeFile(result.path);
        console.log(JSON.stringify(result));
        return;
      }
      if (action === "prepare") {
        if (existsSync(draft))
          throw new Error(
            "El plan ya existe. Edita " +
              draft +
              " o guarda una copia antes de regenerar.",
          );
        const plan = propose(
          p,
          source,
          values.language,
          Boolean(values.silences),
          Boolean(values["skip-text"]),
        );
        writeFileSync(draft, JSON.stringify(plan, null, 2) + "\n", {
          flag: "wx",
        });
      }
      const plan = editSchema.parse(JSON.parse(readFileSync(draft, "utf8")));
      const meta = probe(file);
      if (
        plan.production !== id ||
        plan.source !== source ||
        plan.sourceHash !== localFileDigest(file) ||
        plan.fps !== p.fps ||
        plan.frames !== Math.floor(meta.duration * p.fps + 0.001)
      )
        throw new Error(
          "El plan no corresponde a la fuente y al tiempo de esta producción.",
        );
      const key = digest({ plan, version: trace.version });
      const signoff = join(root, key + ".approval.json");
      const needsApproval =
        plan.broll.length > 0 ||
        plan.music !== null ||
        plan.takes.length !== 1 ||
        plan.takes[0]!.start !== 0 ||
        plan.takes[0]!.end !== plan.frames;
      const approved =
        existsSync(signoff) &&
        approval.parse(JSON.parse(readFileSync(signoff, "utf8"))).key === key;
      trace.parameters = { source, action, key, needsApproval, approved };
      trace.artifact = describeFile(draft);
      console.log(
        JSON.stringify({
          draft,
          key,
          frames: lengthOf(plan),
          takes: plan.takes,
          words: plan.words.length,
          needsApproval,
          approved,
        }),
      );
      if (action === "approve") {
        if (values.key !== key)
          throw new Error(
            "Indica la huella exacta del plan revisado con --key.",
          );
        if (approved)
          throw new Error("Ya existe una autorización de este plan.");
        atomicJson(
          signoff,
          approval.parse({
            key,
            at: new Date().toISOString(),
            by: values.by,
            evidence: values.evidence,
          }),
        );
        trace.artifact = describeFile(signoff);
      }
      if (action === "render") {
        if (needsApproval && !approved)
          throw new Error(
            "Los cortes requieren aprobación explícita del plan actual.",
          );
        const target = join(folder, "montaje.mp4");
        renderEdit(p, plan, target);
        if (describeFile(draft).sha256 !== trace.artifact.sha256)
          throw new Error("El plan cambió durante el render.");
        exportEdit(plan, folder, file);
        trace.artifact = describeFile(target);
        console.log("Montaje interno y archivos de edición en " + folder);
      }
    },
  );
}
main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
