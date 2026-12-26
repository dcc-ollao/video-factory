import { renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { ZodError } from "zod";
import { Ledger, realDirectory } from "../providers/higgsfield/ledger";
import {
  MonthlyHistory,
  monthlyReport,
  workspaceUsage,
} from "../providers/higgsfield/monthly";
import { credits } from "../providers/higgsfield/units";

const usage = `npm run credits [-- --json]
npm run credits -- observe --remaining N --total 1000 --reset YYYY-MM-DDTHH:mm:ssZ [--json]`;
const local = (iso: string) =>
  new Date(iso).toLocaleString("es-CL", {
    timeZone: "America/Santiago",
    dateStyle: "medium",
    timeStyle: "short",
  });
const number = (value: string | number) =>
  Number(value).toLocaleString("es-CL", { maximumFractionDigits: 6 });

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      remaining: { type: "string" },
      total: { type: "string" },
      reset: { type: "string" },
      json: { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  if (values.help) return console.log(usage);
  const { remaining, total, reset } = values;
  const history = new MonthlyHistory();
  let rows;
  if (
    !positionals.length &&
    remaining === undefined &&
    total === undefined &&
    reset === undefined
  )
    rows = history.read();
  else if (
    positionals.length === 1 &&
    positionals[0] === "observe" &&
    remaining &&
    total &&
    reset
  )
    rows = await history.observe({ remaining, total, reset });
  else throw new Error(usage);

  const account = monthlyReport(rows);
  const ledger = new Ledger();
  const workspaces = [];
  const lines = ["# Higgsfield · Créditos mensuales", ""];
  if (account.status === "missing" || account.status === "expired") {
    if (account.status === "expired")
      lines.push(
        `El ciclo cerró el ${local(account.lastReset)}. Saldo del nuevo ciclo pendiente.`,
      );
    lines.push(
      "Verifica el saldo mensual y el reinicio en la suscripción de Higgsfield.",
    );
  } else {
    if (account.status === "stale")
      lines.push("**Lectura antigua. Actualiza antes de planificar.**", "");
    lines.push(
      `**${number(account.remaining)} de ${number(account.total)} disponibles** al ${local(account.observedAt)} (Santiago).`,
      "",
      `Consumo neto de ${number(account.used)} créditos (${number(account.percent)}%).`,
      `Reinicio el ${local(account.reset)} (Santiago). Los créditos sin usar vencen.`,
    );
    if (account.dailyGuide !== null)
      lines.push(
        `Promedio disponible por día hasta el cierre · ${number(account.dailyGuide)} créditos.`,
      );
    if (account.newCycle) lines.push("Primer registro de un ciclo nuevo.");
    if (account.change)
      lines.push(
        `Cambio de saldo desde la lectura anterior · ${account.change > 0 ? "+" : ""}${number(account.change)}.`,
      );
    for (const alert of account.alerts) lines.push("", `**${alert}**`);
    lines.push(
      "",
      "## Video Factory en este equipo",
      "",
      "Las reservas y los cargos locales pueden estar reflejados en el saldo de arriba. Se muestran por separado.",
      "",
    );
    for (const key of ledger.workspaces()) {
      const usage = workspaceUsage(ledger.read(key), account);
      if (!usage.brands.length) continue;
      workspaces.push(usage);
      lines.push(
        `### Espacio ${usage.workspace}`,
        "",
        "| Marca | Liquidados del ciclo | Reservas pendientes |",
        "| --- | ---: | ---: |",
      );
      for (const row of usage.brands)
        lines.push(
          `| ${row.brand} | ${number(row.settled)} | ${number(row.pending)} |`,
        );
      lines.push(
        `| Total | ${number(usage.settled)} | ${number(usage.pending)} |`,
        "",
      );
    }
    if (!workspaces.length)
      lines.push(
        "Sin movimientos locales de este ciclo ni reservas pendientes.",
      );
  }
  const recent = rows
    .slice(-14)
    .reverse()
    .map((row) => ({
      at: row.at,
      remaining: credits(row.remaining),
      reset: row.reset,
    }));
  if (recent.length) {
    lines.push(
      "",
      "## Últimas lecturas · hora de Santiago",
      "",
      "| Consulta | Saldo | Reinicio |",
      "| --- | ---: | --- |",
    );
    for (const row of recent)
      lines.push(
        `| ${local(row.at)} | ${number(row.remaining)} | ${local(row.reset)} |`,
      );
  }
  const report = lines.join("\n") + "\n";
  const directory = realDirectory(join("output", "higgsfield"));
  const tmp = join(directory, `.credits-${randomUUID()}`);
  writeFileSync(tmp, report, { flag: "wx", mode: 0o600 });
  renameSync(tmp, join(directory, "credits.md"));
  console.log(
    values.json
      ? JSON.stringify({ account, workspaces, recent }, null, 2)
      : report,
  );
}

main().catch((error: unknown) => {
  console.error(
    error instanceof ZodError
      ? "Lectura inválida. Revisa el rango, la fecha UTC y el historial local."
      : error instanceof Error
        ? error.message
        : "Error al leer los créditos de Higgsfield.",
  );
  process.exitCode = 1;
});
