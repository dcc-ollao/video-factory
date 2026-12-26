import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import {
  atomicJson,
  lockDirectory,
  readJson,
  realDirectory,
  type State,
} from "./ledger";
import { addUnits, credits, creditUnits } from "./units";

export const monthlyLimit = creditUnits("1000");
const day = 86_400_000;
const readingSchema = z.strictObject({
  at: z.iso.datetime(),
  reset: z.iso.datetime(),
  remaining: z.number().int().min(0).max(monthlyLimit),
});
type Reading = z.infer<typeof readingSchema>;
const historySchema = z.strictObject({
  version: z.literal(1),
  limit: z.literal(monthlyLimit),
  readings: z.array(readingSchema),
});

// Usa el cierre anterior cuando existe. Estima el inicio si falta esa lectura.
function startOf(reset: string, lastReset?: string) {
  const end = new Date(reset);
  if (lastReset && end.getTime() - Date.parse(lastReset) <= 32 * day)
    return lastReset;
  const start = new Date(end);
  start.setUTCDate(1);
  start.setUTCMonth(start.getUTCMonth() - 1);
  const maxDay = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 0),
  ).getUTCDate();
  start.setUTCDate(Math.min(end.getUTCDate(), maxDay));
  return start.toISOString();
}

function validateReading(next: Reading, last?: Reading) {
  const at = Date.parse(next.at);
  const reset = Date.parse(next.reset);
  if (reset <= at || reset - at > 32 * day)
    throw new Error(
      "Verifica el próximo reinicio mensual en UTC. Debe ser futuro y cercano.",
    );
  if (!last) return;
  if (
    at < Date.parse(last.at) ||
    (at === Date.parse(last.at) && last.remaining !== next.remaining)
  )
    throw new Error(
      "La lectura es anterior o contradice la registrada en el mismo instante.",
    );
  if (
    last.reset !== next.reset &&
    (at < Date.parse(last.reset) || reset - Date.parse(last.reset) < 27 * day)
  )
    throw new Error(
      "Cambió la fecha antes del cierre o el intervalo no es mensual. Verifica la cuenta y el plan.",
    );
}

export class MonthlyHistory {
  private readonly path: string;
  constructor(private readonly directory = ".video-factory") {
    this.path = join(directory, "higgsfield-monthly.json");
  }

  read(): Reading[] {
    if (!existsSync(this.path)) return [];
    const { readings } = historySchema.parse(readJson(this.path));
    readings.forEach((row, index) => validateReading(row, readings[index - 1]));
    return readings;
  }

  async observe(
    input: { remaining: string; total: string; reset: string },
    now = new Date(),
  ) {
    if (creditUnits(input.total) !== monthlyLimit)
      throw new Error(
        "El plan observado no es de 1.000 créditos mensuales. Revisa la cuenta.",
      );
    const next = readingSchema.parse({
      at: now.toISOString(),
      reset: new Date(z.iso.datetime().parse(input.reset)).toISOString(),
      remaining: creditUnits(input.remaining),
    });
    return lockDirectory(
      join(realDirectory(this.directory), "monthly.lock"),
      "Ya hay otra lectura de Higgsfield en curso.",
      () => {
        const readings = this.read();
        const last = readings.at(-1);
        validateReading(next, last);
        if (next.at !== last?.at) {
          readings.push(next);
          atomicJson(this.path, { version: 1, limit: monthlyLimit, readings });
        }
        return readings;
      },
    );
  }
}

export function monthlyReport(readings: Reading[], now = new Date()) {
  const current = readings.at(-1);
  if (!current) return { status: "missing" } as const;
  const time = now.getTime();
  const end = Date.parse(current.reset);
  const age = time - Date.parse(current.at);
  if (age < 0)
    throw new Error("La última lectura tiene fecha futura. Revisa el reloj.");
  if (time >= end)
    return {
      status: "expired",
      lastReset: current.reset,
      lastSeen: current.at,
    } as const;
  const previous = readings.at(-2);
  const priorCycle = [...readings]
    .reverse()
    .find((row) => row.reset !== current.reset);
  const start = startOf(current.reset, priorCycle?.reset);
  const used = monthlyLimit - current.remaining;
  const days = Math.ceil((end - time) / day);
  const fresh = age <= 36 * 3_600_000;
  const alerts: string[] = [];
  if (!fresh) alerts.push("Saldo sin verificar hace más de 36 horas.");
  if (fresh) {
    const level = [100, 95, 80].find(
      (percent) => used * 100 >= monthlyLimit * percent,
    );
    if (level) alerts.push(`Consumo de al menos ${level}% del plan.`);
    if (days <= 3 && current.remaining > 0)
      alerts.push(
        "Quedan hasta 72 horas. Los créditos sin usar vencen al cierre.",
      );
    else if (days <= 7 && current.remaining > monthlyLimit / 4)
      alerts.push("Última semana con más de un cuarto del plan disponible.");
  }
  const same = previous?.reset === current.reset;
  return {
    status: fresh ? "current" : "stale",
    start,
    reset: current.reset,
    observedAt: current.at,
    total: credits(monthlyLimit),
    used: credits(used),
    remaining: credits(current.remaining),
    percent: Math.floor((used * 10000) / monthlyLimit) / 100,
    days,
    dailyGuide: fresh
      ? credits(Math.floor(current.remaining / days / 10000) * 10000)
      : null,
    newCycle: Boolean(previous && !same),
    change: same
      ? (current.remaining - previous.remaining) / creditUnits("1")
      : null,
    alerts,
  } as const;
}

// Un recibo puede estar reflejado en el saldo web incluso antes de la liquidación local.
// Mantén estos importes separados del consumo global.
export function workspaceUsage(
  state: State,
  period: { start: string; reset: string },
) {
  type Amounts = { settled: number; pending: number };
  const groups = new Map<string, Amounts>();
  const start = Date.parse(period.start);
  const end = Date.parse(period.reset);
  for (const attempt of state.attempts) {
    const created = Date.parse(attempt.createdAt);
    const receipt = attempt.confirmed;
    if (created >= end || (created < start && receipt?.settlement)) continue;
    const name = attempt.brandId ?? "sin-marca";
    const amounts = groups.get(name) ?? { settled: 0, pending: 0 };
    if (receipt?.settlement)
      amounts.settled = addUnits([amounts.settled, receipt.units]);
    else
      amounts.pending = addUnits([
        amounts.pending,
        Math.max(attempt.estimate, receipt?.units ?? 0),
      ]);
    groups.set(name, amounts);
  }
  const entries = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  return {
    workspace: state.workspace.slice(0, 8),
    brands: entries.map(([brand, { settled, pending }]) => ({
      brand,
      settled: credits(settled),
      pending: credits(pending),
    })),
    settled: credits(addUnits(entries.map(([, value]) => value.settled))),
    pending: credits(addUnits(entries.map(([, value]) => value.pending))),
  };
}
