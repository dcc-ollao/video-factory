import { randomUUID } from "node:crypto";
import type { HiggsfieldCli } from "./cli";
import {
  approvalSchema,
  quoteSchema,
  type Attempt,
  type Ledger,
  type Quote,
  type State,
} from "./ledger";
import {
  prepareGeneration,
  verifyReferenceScope,
  type Generation,
  type Plan,
} from "./plan";
import { addUnits, digest } from "./units";

const now = () => new Date().toISOString();
const retryableStatuses = ["failed", "cancelled", "canceled", "nsfw"];

const commitment = (attempt: Attempt) =>
  Math.max(attempt.estimate, attempt.confirmed?.units ?? 0);

function productionCommitments(state: State, production: string) {
  return addUnits(
    state.attempts
      .filter((attempt) => attempt.production === production)
      .map(commitment),
  );
}

function workspaceReservations(state: State) {
  return addUnits(
    state.attempts
      .filter(({ confirmed }) => !confirmed?.settlement)
      .map(commitment),
  );
}

export function ownAttempt(state: State, production: string, id: string) {
  const attempt = state.attempts.find(
    (entry) => entry.id === id && entry.production === production,
  );
  if (!attempt)
    throw new Error("El intento no pertenece a esta producción y workspace.");
  return attempt;
}

export function knownJob(attempt: Attempt) {
  if (attempt.submission.state !== "submitted")
    throw new Error("El envío requiere conciliación por ID de trabajo.");
  return attempt.submission;
}

export function createWorkflow(cli: HiggsfieldCli, ledger: Ledger) {
  return {
    quote(plan: Plan, verifyCreative?: () => void) {
      const workspace = cli.workspace();
      verifyReferenceScope(plan, workspace.key);
      const requests = plan.scenes.filter(
        (scene): scene is Generation => scene.mode !== "local",
      );
      if (!requests.length)
        throw new Error(
          "El plan usa recursos locales. No necesita cotización.",
        );
      const models = new Map(
        [...new Set(requests.map((request) => request.model))].map(
          (model) => [model, cli.model(workspace.id, model)] as const,
        ),
      );
      const prepared = requests.map((scene) => {
        const model = models.get(scene.model);
        if (!model)
          throw new Error("No se pudo verificar el modelo del recurso.");
        return { scene, ...prepareGeneration(scene, model) };
      });
      const resources = prepared.map(({ scene, args, fingerprint }) => {
        verifyCreative?.();
        return {
          assetId: scene.assetId,
          sceneId: scene.sceneId,
          fingerprint,
          estimate: cli.quote(workspace.id, scene.model, args),
        };
      });
      const current = cli.workspace(workspace.id);
      const state = ledger.read(workspace.key);
      return {
        ticket: quoteSchema.parse({
          version: 1,
          production: plan.productionId,
          planHash: digest(plan),
          workspace: workspace.key,
          plan: current.plan,
          createdAt: now(),
          balance: current.balance,
          resources,
        }),
        reserved: workspaceReservations(state),
        committed: productionCommitments(state, plan.productionId),
        resources: prepared.map(({ scene, effective }) => {
          // El informe admite parámetros de trabajo. El texto y los IDs de medios se quedan en el plan.
          const publicParams = Object.fromEntries(
            Object.entries(effective).filter(([key]) =>
              [
                "aspect_ratio",
                "resolution",
                "duration",
                "mode",
                "quality",
                "generate_audio",
                "sound",
                "bitrate_mode",
                "output_format",
                "batch_size",
              ].includes(key),
            ),
          );
          return {
            assetId: scene.assetId,
            model: scene.model,
            parameters: publicParams,
          };
        }),
      };
    },

    async approve(
      plan: Plan,
      quote: Quote,
      input: { max: number; by: string; evidence: string },
    ) {
      const workspace = cli.workspace();
      if (
        quote.production !== plan.productionId ||
        quote.planHash !== digest(plan) ||
        quote.workspace !== workspace.key
      )
        throw new Error(
          "La cotización debe corresponder al plan actual y al workspace seleccionado.",
        );
      verifyReferenceScope(plan, workspace.key);
      return ledger.locked(workspace.key, (state, save) => {
        const committed = productionCommitments(state, plan.productionId);
        if (input.max < committed)
          throw new Error("El límite no cubre los intentos anteriores.");
        const record = { quote, approvedAt: now(), ...input };
        const approval = approvalSchema.parse({
          ...record,
          id: digest(record),
        });
        state.approvals.push(approval);
        save();
        return approval.id;
      });
    },

    async submit(
      plan: Plan,
      asset: string,
      approvalId: string,
      options: {
        retry?: string;
        brandId?: string;
        verifyAvailable?: () => void;
        verifyCreative?: () => void;
      } = {},
    ) {
      const workspace = cli.workspace();
      return ledger.locked(workspace.key, (state, save) => {
        const approval = state.approvals
          .filter(({ quote }) => quote.production === plan.productionId)
          .at(-1);
        if (
          !approval ||
          approval.id !== approvalId ||
          approval.quote.workspace !== workspace.key ||
          approval.quote.planHash !== digest(plan)
        )
          throw new Error(
            "Falta la aprobación vigente del límite para este plan y workspace.",
          );
        verifyReferenceScope(plan, workspace.key);
        if (
          state.attempts.some(
            ({ submission }) => submission.state !== "submitted",
          )
        )
          throw new Error(
            "Hay un envío de estado desconocido en el workspace. Concilia su ID antes de enviar.",
          );
        const request = plan.scenes.find(
          (scene): scene is Generation =>
            scene.mode !== "local" && scene.assetId === asset,
        );
        const quote = approval.quote.resources.find(
          ({ assetId }) => assetId === asset,
        );
        if (!request || !quote || quote.sceneId !== request.sceneId)
          throw new Error("El recurso no figura en la cotización aprobada.");
        const previous = state.attempts
          .filter(
            (attempt) =>
              attempt.production === plan.productionId &&
              attempt.request.assetId === asset,
          )
          .at(-1);
        if (previous) {
          const status = knownJob(previous).status;
          if (
            options.retry !== previous.id ||
            (!retryableStatuses.includes(status ?? "") &&
              previous.review?.decision !== "rejected")
          )
            throw new Error(
              "El recurso ya tiene un intento. Solo un fallo terminal o rechazo revisado permite un reintento explícito.",
            );
        } else if (options.retry)
          throw new Error("No existe el intento anterior que se indicó.");
        const { args, effective, fingerprint } = prepareGeneration(
          request,
          cli.model(workspace.id, request.model),
        );
        if (fingerprint !== quote.fingerprint)
          throw new Error(
            "El esquema o los parámetros efectivos cambiaron. Cotiza y aprueba el plan de nuevo.",
          );
        options.verifyCreative?.();
        const estimate = cli.quote(workspace.id, request.model, args);
        const total = addUnits([
          productionCommitments(state, plan.productionId),
          estimate,
        ]);
        if (total > approval.max)
          throw new Error("El costo actualizado supera el límite aprobado.");
        const current = cli.workspace(workspace.id);
        if (estimate > current.balance - workspaceReservations(state))
          throw new Error(
            "Saldo insuficiente tras considerar las reservas pendientes del workspace.",
          );
        options.verifyAvailable?.();
        const attempt: Attempt = {
          id: randomUUID(),
          production: plan.productionId,
          brandId: options.brandId,
          request,
          effective,
          estimate,
          workspacePlan: current.plan,
          approvalId,
          createdAt: now(),
          confirmed: null,
          submission: { state: "reserved" },
        };
        state.attempts.push(attempt);
        save();
        let jobId: string;
        try {
          jobId = cli.create(workspace.id, request.model, args);
          if (
            state.attempts.some(
              ({ submission }) =>
                submission.state === "submitted" && submission.jobId === jobId,
            )
          )
            throw new Error(
              "La CLI devolvió un ID de trabajo que ya estaba en el registro.",
            );
        } catch {
          attempt.submission = { state: "unknown" };
          save();
          throw new Error(
            "Envío de resultado desconocido. Conserva la reserva y concilia el intento " +
              attempt.id +
              ".",
          );
        }
        attempt.submission = { state: "submitted", jobId };
        try {
          save();
        } catch {
          throw new Error(
            "No se pudo registrar la respuesta. Concilia el intento " +
              attempt.id +
              " con el trabajo " +
              jobId +
              ".",
          );
        }
        return { attempt: attempt.id, job: jobId, estimate };
      });
    },

    async refresh(production: string, id: string) {
      const workspace = cli.workspace();
      return ledger.locked(workspace.key, (state, save) => {
        const attempt = ownAttempt(state, production, id);
        const submission = knownJob(attempt);
        const job = cli.job(workspace.id, submission.jobId);
        const model = job.job_type ?? job.job_set_type;
        if (model && model !== attempt.request.model)
          throw new Error(
            "El modelo del trabajo de Higgsfield no coincide con el recurso solicitado.",
          );
        submission.status = job.status;
        save();
        return {
          attempt: id,
          job: submission.jobId,
          status: job.status,
          confirmed: attempt.confirmed,
        };
      });
    },

    async recover(
      production: string,
      id: string,
      jobId: string,
      recovery: { by: string; evidence: string },
    ) {
      const workspace = cli.workspace();
      return ledger.locked(workspace.key, (state, save) => {
        const attempt = ownAttempt(state, production, id);
        if (attempt.submission.state === "submitted")
          throw new Error("El intento ya tiene un trabajo registrado.");
        if (
          state.attempts.some(
            ({ submission }) =>
              submission.state === "submitted" && submission.jobId === jobId,
          )
        )
          throw new Error("Ese trabajo ya está asociado a otro intento.");
        const job = cli.job(workspace.id, jobId);
        const model = job.job_type ?? job.job_set_type;
        const time = Date.parse(job.created_at ?? "");
        const submittedAt = Date.parse(attempt.createdAt);
        const params = job.params;
        if (
          model !== attempt.request.model ||
          !params ||
          Object.entries(attempt.effective).some(
            ([key, value]) =>
              !Object.hasOwn(params, key) ||
              digest(params[key]) !== digest(value),
          ) ||
          !Number.isFinite(time) ||
          time < submittedAt - 30_000 ||
          time > submittedAt + 120_000
        )
          throw new Error(
            "Higgsfield no devolvió evidencia suficiente para vincular el trabajo con el intento.",
          );
        attempt.submission = {
          state: "submitted",
          jobId: job.id,
          status: job.status,
          recovery: { ...recovery, at: now() },
        };
        save();
        return { attempt: id, job: job.id, status: job.status };
      });
    },

    async recordCharge(
      production: string,
      id: string,
      jobId: string,
      receipt: {
        units: number;
        transactionId: string;
        by: string;
        evidence: string;
        settled?: boolean;
      },
    ) {
      const workspace = cli.workspace();
      return ledger.locked(workspace.key, (state, save) => {
        const attempt = ownAttempt(state, production, id);
        const submission = knownJob(attempt);
        if (submission.jobId !== jobId)
          throw new Error(
            "El recibo debe identificar el trabajo exacto del intento.",
          );
        const { settled, ...payment } = receipt;
        if (
          settled &&
          !["completed", ...retryableStatuses].includes(submission.status ?? "")
        )
          throw new Error(
            "Actualiza y verifica el estado terminal del trabajo antes de registrar la liquidación.",
          );
        const previous = attempt.confirmed;
        if (
          previous
            ? !settled ||
              previous.settlement ||
              previous.transactionId !== receipt.transactionId ||
              previous.units !== receipt.units
            : state.attempts.some(
                ({ confirmed }) =>
                  confirmed?.transactionId === receipt.transactionId,
              )
        )
          throw new Error(
            "El intento o recibo ya tiene una conciliación registrada.",
          );
        attempt.confirmed = previous ?? {
          ...payment,
          source: "operator-receipt",
          checkedAt: now(),
        };
        if (settled)
          attempt.confirmed.settlement = {
            by: receipt.by,
            evidence: receipt.evidence,
            checkedAt: now(),
          };
        save();
        return { attempt: id, job: jobId, confirmed: attempt.confirmed };
      });
    },

    summary(production: string) {
      const workspace = cli.workspace();
      const state = ledger.read(workspace.key);
      return {
        workspace: workspace.key,
        plan: workspace.plan,
        balance: workspace.balance,
        reserved: workspaceReservations(state),
        committed: productionCommitments(state, production),
        attempts: state.attempts
          .filter((attempt) => attempt.production === production)
          .map((attempt) => ({
            id: attempt.id,
            asset: attempt.request.assetId,
            at: attempt.createdAt,
            state: attempt.submission.state,
            job:
              attempt.submission.state === "submitted"
                ? attempt.submission.jobId
                : undefined,
            status:
              attempt.submission.state === "submitted"
                ? attempt.submission.status
                : undefined,
            estimate: attempt.estimate,
            confirmed: attempt.confirmed && {
              units: attempt.confirmed.units,
              source: attempt.confirmed.source,
              settled: Boolean(attempt.confirmed.settlement),
            },
            media: attempt.media,
            review: attempt.review?.decision,
          })),
      };
    },
  };
}
