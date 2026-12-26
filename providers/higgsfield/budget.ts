import type { Quote } from "./ledger";
import type { Generation, Plan } from "./plan";
import { addUnits, creditUnits, credits } from "./units";

export function comparisonFor(request: Generation) {
  const pricing = request.pricing;
  if (
    !pricing ||
    pricing.unlimited === "unverified" ||
    !pricing.alternatives.length
  )
    throw new Error(
      "Comprueba Unlimited y compara al menos dos modelos para " +
        request.assetId +
        ".",
    );
  const models = new Set([request.model]);
  for (const { model } of pricing.alternatives) {
    if (models.has(model))
      throw new Error("La comparación requiere modelos distintos.");
    models.add(model);
  }
  return pricing;
}

export function checkComparison(plan: Plan, quote: Quote) {
  const requests = plan.scenes.filter(
    (s): s is Generation => s.mode !== "local",
  );
  if (requests.length !== quote.resources.length)
    throw new Error("Cotiza todos los recursos de la fase.");
  for (const request of requests) {
    const pricing = comparisonFor(request);
    const row = quote.resources.find((r) => r.assetId === request.assetId);
    if (
      !row?.alternatives ||
      row.previousAttempt === undefined ||
      row.sceneId !== request.sceneId ||
      row.alternatives.length !== pricing.alternatives.length ||
      row.alternatives.some(
        (a, i) => a.model !== pricing.alternatives[i]?.model,
      )
    )
      throw new Error(
        "Falta una comparación vigente por recurso. Vuelve a cotizar.",
      );
    if (row.estimate > 0 && pricing.unlimited === "available")
      throw new Error("Usa Unlimited a cero créditos. La CLI cotizó un cargo.");
    if (
      row.alternatives.some((a) => a.estimate < row.estimate) &&
      !pricing.justification
    )
      throw new Error(
        "Justifica la elección del modelo más caro antes de pedir autorización.",
      );
  }
}

// Verifica el importe en la declaración literal. El operador debe comprobar
// que procede del usuario y corresponde a esta cotización, sin redactarla por él.
export function checkAuthorization(
  quote: Quote,
  max: number,
  by: string,
  evidence: string,
) {
  if (quote.priorCommitments === undefined || max < quote.priorCommitments)
    throw new Error(
      "Falta una cotización vigente que cubra los intentos anteriores.",
    );
  const amount = max - quote.priorCommitments;
  const cost = addUnits(quote.resources.map((r) => r.estimate));
  if (amount < cost)
    throw new Error(
      "El importe no cubre la fase. Cotiza solo los recursos autorizados.",
    );
  if (amount === 0) return amount;
  const statement = evidence
    .trim()
    .match(
      /^(?:autorizo|apruebo|gasta|puedes gastar)(?: (?:gastar|el gasto de))?(?: (?:hasta|los))? (\d+(?:[.,]\d{1,6})?) cr[eé]ditos?(?: (?:de|en|para) Higgsfield)?[.!]?$/iu,
    );
  if (
    !by.trim() ||
    /\b(?:codex|claude|chatgpt|assistant|agent|agente|automático|asistente|bot)\b/iu.test(
      by,
    ) ||
    !statement?.[1] ||
    creditUnits(statement[1].replace(",", ".")) !== amount
  )
    throw new Error(
      "Se requiere la aprobación literal del usuario por " +
        credits(amount) +
        " créditos nuevos de Higgsfield. La aprobación creativa y las notas del agente no autorizan gastos.",
    );
  return amount;
}
