import { existsSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { slug } from "../src/contracts/schemas";
import { connectCli, type HiggsfieldCli } from "../providers/higgsfield/cli";
import {
  atomicJson,
  Ledger,
  quoteSchema,
  readJson,
} from "../providers/higgsfield/ledger";
import { createMediaWorkflow } from "../providers/higgsfield/media";
import {
  MonthlyHistory,
  monthlyReport,
  workspaceUsage,
} from "../providers/higgsfield/monthly";
import {
  generationSchema,
  hashSchema,
  modelId,
  planForProduction,
  prepareGeneration,
  providerId,
  verifyAvailableAssetIds,
  visualKind,
} from "../providers/higgsfield/plan";
import {
  addUnits,
  credits,
  creditUnits,
  digest,
} from "../providers/higgsfield/units";
import { createWorkflow } from "../providers/higgsfield/workflow";
import { requireCreative } from "./board";
import { readProduction } from "./registry";

const usage = [
  "Video Factory / Higgsfield",
  "  account",
  "  catalog [--kind image|video]",
  "  model MODELO",
  "  live-check",
  "  plan PRODUCCIÓN",
  "  quote PRODUCCIÓN",
  "  approve PRODUCCIÓN --quote SHA256 --max-credits ACUMULADO --by USUARIO --evidence 'APROBACIÓN LITERAL DE CRÉDITOS NUEVOS'",
  "  submit PRODUCCIÓN RECURSO --approval SHA256 [--retry INTENTO]",
  "  ledger PRODUCCIÓN",
  "  status PRODUCCIÓN INTENTO",
  "  recover PRODUCCIÓN INTENTO --job UUID --by RESPONSABLE --evidence REGISTRO",
  "  record-charge PRODUCCIÓN INTENTO --job UUID --credits N --transaction REFERENCIA --by RESPONSABLE --evidence REGISTRO [--settled]",
  "  stage PRODUCCIÓN INTENTO",
  "  review PRODUCCIÓN INTENTO --decision approved|rejected --sha256 SHA256 --by REVISOR --notes TEXTO",
  "  import PRODUCCIÓN INTENTO [--attach]",
].join("\n");

const options = {
  kind: { type: "string" },
  quote: { type: "string" },
  "max-credits": { type: "string" },
  approval: { type: "string" },
  retry: { type: "string" },
  job: { type: "string" },
  by: { type: "string" },
  evidence: { type: "string" },
  credits: { type: "string" },
  transaction: { type: "string" },
  decision: { type: "string" },
  sha256: { type: "string" },
  notes: { type: "string" },
  settled: { type: "boolean" },
  attach: { type: "boolean" },
  help: { type: "boolean", short: "h" },
} as const;
const commands = {
  account: [0, []],
  catalog: [0, ["kind"]],
  model: [1, []],
  "live-check": [0, []],
  plan: [1, []],
  quote: [1, []],
  approve: [1, ["quote", "max-credits", "by", "evidence"]],
  submit: [2, ["approval", "retry"]],
  ledger: [1, []],
  status: [2, []],
  recover: [2, ["job", "by", "evidence"]],
  "record-charge": [
    2,
    ["job", "credits", "transaction", "by", "evidence", "settled"],
  ],
  stage: [2, []],
  review: [2, ["decision", "sha256", "by", "notes"]],
  import: [2, ["attach"]],
} satisfies Record<string, [number, (keyof typeof options)[]]>;

const print = (value: unknown) => console.log(JSON.stringify(value, null, 2));
const ticketFile = (production: string, quote: string) =>
  join("output", "higgsfield", production, "quote-" + quote + ".json");

function liveCheck(cli: HiggsfieldCli) {
  const account = cli.workspace();
  const accountPlan = cli.account(account.id);
  const catalog = cli.catalog(account.id);
  const samples = [
    { model: "z_image", kind: "image", parameters: { aspect_ratio: "16:9" } },
    {
      model: "seedance_2_5",
      kind: "video",
      parameters: {
        aspect_ratio: "9:16",
        duration: 5,
        mode: "t2v",
        resolution: "720p",
        generate_audio: false,
        bitrate_mode: "standard",
      },
    },
  ] as const;
  const estimates = samples.map((sample) => {
    if (
      !catalog.some(
        ({ job_type, type }) =>
          job_type === sample.model && type === sample.kind,
      )
    )
      throw new Error(
        "El modelo de la prueba pública no está disponible en este catálogo.",
      );
    const details = cli.model(account.id, sample.model);
    const request = generationSchema.parse({
      ...sample,
      sceneId: "fixture",
      mode: "generative",
      assetId: "fixture",
      intent: "fondo",
      technique: "Estudio editorial de geometría",
      continuity: "Sin referencias.",
      prompt: "Plain studio study of soft light on neutral geometric shapes",
      promptAuthorization: {
        by: "Video Factory",
        evidence: "Prueba pública sin archivos ni datos de cliente",
      },
      references: [],
      license: "Muestra de cotización",
    });
    const { args } = prepareGeneration(request, details);
    return {
      model: sample.model,
      schemaParameters: details.params.length,
      credits: credits(cli.quote(account.id, sample.model, args)),
    };
  });
  const final = cli.workspace(account.id);
  if (final.balance !== account.balance)
    throw new Error(
      "El saldo del workspace varió durante la comprobación de solo lectura.",
    );
  return {
    cli: "1.2.2",
    subscription: accountPlan,
    workspacePlan: account.plan,
    models: catalog.length,
    balanceBefore: credits(account.balance),
    balanceAfter: credits(final.balance),
    estimates,
    submitted: 0,
    uploads: 0,
  };
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options,
  });
  const [command, first, second] = positionals;
  if (values.help || !command) {
    console.log(usage);
    return;
  }
  if (!Object.hasOwn(commands, command))
    throw new Error("Comando Higgsfield desconocido. Usa --help.");
  const name = command as keyof typeof commands;
  const [count, allowed]: [number, string[]] = commands[name];
  if (
    positionals.length - 1 !== count ||
    Object.keys(values).some((key) => !allowed.includes(key))
  )
    throw new Error("Argumentos incorrectos para " + name + ". Usa --help.");
  const required = (key: keyof typeof options) => {
    const value = values[key];
    if (typeof value !== "string" || !value.trim())
      throw new Error("Falta --" + key + ".");
    return value.trim();
  };
  const productionId =
    first && name !== "model" ? slug.parse(first) : undefined;
  const readPlan = (forQuote = false) => {
    if (!productionId) throw new Error("Indica el ID de la producción.");
    const path = join("productions", productionId, "higgsfield-plan.json");
    if (!existsSync(path))
      throw new Error(
        "Falta " + path + ". Consulta docs/provider-integration.md.",
      );
    const production = readProduction(productionId);
    const plan = planForProduction(readJson(path), production);
    if (forQuote)
      verifyAvailableAssetIds(
        production,
        plan.scenes.flatMap((scene) =>
          scene.mode === "local" ? [] : [scene.assetId],
        ),
      );
    return plan;
  };
  if (name === "plan") {
    const plan = readPlan();
    return print({
      production: plan.productionId,
      hash: digest(plan),
      scenes: plan.scenes.map(({ sceneId, mode, intent }) => ({
        sceneId,
        mode,
        intent,
      })),
    });
  }
  const creative =
    productionId && ["quote", "approve", "submit"].includes(name)
      ? requireCreative(productionId)
      : undefined;
  const reviewedPlan = creative ? readPlan(name === "quote") : undefined;
  const verifyCreative = () => {
    if (
      !productionId ||
      !reviewedPlan ||
      digest(readPlan()) !== digest(reviewedPlan) ||
      creative !== requireCreative(productionId)
    )
      throw new Error("El storyboard o el plan cambió durante la revisión.");
  };
  if (creative) verifyCreative();
  const cli = connectCli();
  if (name === "live-check") return print(liveCheck(cli));
  if (name === "account" || name === "catalog" || name === "model") {
    const workspace = cli.workspace();
    if (name === "account")
      return print({
        workspace: workspace.key,
        workspacePlan: workspace.plan,
        subscription: cli.account(workspace.id),
        workspaceCredits: credits(workspace.balance),
      });
    if (name === "model")
      return print(cli.model(workspace.id, modelId.parse(first)));
    const kind =
      values.kind === undefined ? undefined : visualKind.parse(values.kind);
    return print(
      cli.catalog(workspace.id).filter((entry) => !kind || entry.type === kind),
    );
  }
  if (!productionId) throw new Error("Indica el ID de la producción.");
  const binding = (key: string) =>
    join("output", "higgsfield", productionId, "creative-" + key + ".json");
  const verifyReview = (key: string) => {
    if (
      !existsSync(binding(key)) ||
      readJson(binding(key)) !== requireCreative(productionId)
    )
      throw new Error("La aceptación creativa cambió. Vuelve a cotizar.");
  };
  const ledger = new Ledger();
  const tracking = (workspace: string) => {
    let account;
    try {
      account = monthlyReport(new MonthlyHistory().read());
    } catch {
      // La conciliación de un trabajo sigue disponible con el historial mensual dañado.
      return {
        status: "invalid",
        warning: "Revisa el historial con npm run credits.",
      };
    }
    if (account.status === "missing" || account.status === "expired")
      return account;
    return { account, local: workspaceUsage(ledger.read(workspace), account) };
  };
  const workflow = createWorkflow(cli, ledger);
  const media = createMediaWorkflow(cli, ledger);
  if (name === "quote") {
    const { ticket, reserved, committed, resources } = workflow.quote(
      reviewedPlan!,
      verifyCreative,
    );
    const quote = digest(ticket);
    atomicJson(ticketFile(productionId, quote), ticket);
    atomicJson(binding(quote), creative);
    const total = addUnits(ticket.resources.map(({ estimate }) => estimate));
    return print({
      quote,
      workspace: ticket.workspace,
      plan: ticket.plan,
      planHash: ticket.planHash,
      balance: credits(ticket.balance),
      monthly: tracking(ticket.workspace),
      reserved: credits(reserved),
      priorCommitments: credits(committed),
      total: credits(total),
      cumulativeIfApproved: credits(addUnits([committed, total])),
      shareOfBalancePercent: ticket.balance
        ? Number(((total / ticket.balance) * 100).toFixed(2))
        : null,
      spendingAuthorized: false,
      resources: ticket.resources.map(
        ({ assetId, sceneId, estimate, alternatives }) => ({
          ...resources.find((resource) => resource.assetId === assetId),
          assetId,
          sceneId,
          credits: credits(estimate),
          alternatives: alternatives?.map((a) => ({
            model: a.model,
            credits: credits(a.estimate),
          })),
        }),
      ),
    });
  }
  if (name === "approve") {
    const hash = hashSchema.parse(required("quote"));
    verifyReview(hash);
    const file = ticketFile(productionId, hash);
    if (!existsSync(file))
      throw new Error("No se encontró esa cotización de esta producción.");
    const ticket = quoteSchema.parse(readJson(file));
    if (digest(ticket) !== hash)
      throw new Error("La cotización cambió después de emitirse.");
    const approvedMax = creditUnits(required("max-credits"));
    verifyCreative();
    const approval = await workflow.approve(reviewedPlan!, ticket, {
      max: approvedMax,
      by: required("by"),
      evidence: required("evidence"),
    });
    atomicJson(binding(approval), creative);
    return print({ approval, maxCredits: credits(approvedMax) });
  }
  if (name === "submit") {
    verifyReview(hashSchema.parse(required("approval")));
    const retry = values.retry ? providerId.parse(values.retry) : undefined;
    const assetId = slug.parse(second);
    const { estimate, ...result } = await workflow.submit(
      reviewedPlan!,
      assetId,
      hashSchema.parse(required("approval")),
      {
        retry,
        brandId: readProduction(productionId).brandId,
        verifyCreative,
        verifyAvailable: () => {
          verifyCreative();
          verifyReview(hashSchema.parse(required("approval")));
          verifyAvailableAssetIds(readProduction(productionId), [assetId]);
        },
      },
    );
    return print({ ...result, quotedCredits: credits(estimate) });
  }
  if (name === "ledger") {
    const { balance, reserved, committed, attempts, ...scope } =
      workflow.summary(productionId);
    return print({
      ...scope,
      monthly: tracking(scope.workspace),
      balance: credits(balance),
      reserved: credits(reserved),
      committed: credits(committed),
      attempts: attempts.map(({ estimate, confirmed, ...attempt }) => ({
        ...attempt,
        quotedCredits: credits(estimate),
        receipt: confirmed && {
          credits: credits(confirmed.units),
          source: confirmed.source,
          settled: confirmed.settled,
        },
      })),
    });
  }
  const id = providerId.parse(second);
  if (name === "status") {
    const { confirmed, ...result } = await workflow.refresh(productionId, id);
    return print({
      ...result,
      receipt: confirmed && {
        credits: credits(confirmed.units),
        source: confirmed.source,
      },
    });
  }
  if (name === "recover")
    return print(
      await workflow.recover(
        productionId,
        id,
        providerId.parse(required("job")),
        { by: required("by"), evidence: required("evidence") },
      ),
    );
  if (name === "record-charge") {
    const result = await workflow.recordCharge(
      productionId,
      id,
      providerId.parse(required("job")),
      {
        units: creditUnits(required("credits")),
        transactionId: required("transaction"),
        by: required("by"),
        evidence: required("evidence"),
        settled: values.settled,
      },
    );
    return print({
      attempt: result.attempt,
      job: result.job,
      credits: credits(result.confirmed.units),
      source: result.confirmed.source,
      settled: Boolean(result.confirmed.settlement),
    });
  }
  if (name === "stage") return print(await media.stage(productionId, id));
  if (name === "review")
    return print(
      await media.review(productionId, id, {
        decision: z.enum(["approved", "rejected"]).parse(required("decision")),
        by: required("by"),
        notes: required("notes"),
        sha256: hashSchema.parse(required("sha256")),
      }),
    );
  if (name === "import")
    return print(await media.import(productionId, id, values.attach));
}

main().catch((error: unknown) => {
  if (error instanceof z.ZodError)
    console.error(
      "Documento o argumentos Higgsfield inválidos en " +
        error.issues.map(({ path }) => path.join(".") || "entrada").join(", ") +
        ".",
    );
  else
    console.error(
      error instanceof Error ? error.message : "Falló la operación Higgsfield.",
    );
  process.exitCode = 1;
});
