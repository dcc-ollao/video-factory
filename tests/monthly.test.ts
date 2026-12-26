import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  MonthlyHistory,
  monthlyReport,
  workspaceUsage,
} from "../providers/higgsfield/monthly";
import { creditUnits } from "../providers/higgsfield/units";
import {
  cleanFixture,
  fakeJob,
  fakeWorkspaceKey,
  fixturePlan,
  mockCli,
  tempRoot,
} from "./fixtures/higgsfield";

const reset = "2027-01-06T19:00:00.000Z";
const first = new Date("2026-12-26T05:00:00Z");
const base = { remaining: "1000", total: "1000", reset };
let root: string;
let history: MonthlyHistory;
beforeEach(() => {
  root = tempRoot();
  history = new MonthlyHistory(root);
});
afterEach(() => cleanFixture(root, dirname(root)));

describe("ciclo de la suscripción Higgsfield", () => {
  it("no inventa saldo, separa el cierre del mes calendario y exige una nueva lectura", async () => {
    expect(monthlyReport(history.read(), first)).toEqual({ status: "missing" });
    await history.observe(base, first);
    const readings = await history.observe(base, first);
    expect(readings).toHaveLength(1);
    expect(monthlyReport(readings, first)).toMatchObject({
      status: "current",
      start: "2026-12-06T19:00:00.000Z",
      remaining: "1000",
      used: "0",
      percent: 0,
      dailyGuide: "83.33",
      change: null,
    });
    expect(
      monthlyReport(readings, new Date("2027-01-01T00:00:00Z")),
    ).toMatchObject({ status: "stale", dailyGuide: null });
    expect(monthlyReport(readings, new Date(reset))).toEqual({
      status: "expired",
      lastReset: reset,
      lastSeen: first.toISOString(),
    });
    const next = await history.observe(
      { ...base, remaining: "990", reset: "2027-02-06T19:00:00Z" },
      new Date(reset),
    );
    expect(monthlyReport(next, new Date(reset))).toMatchObject({
      newCycle: true,
      start: reset,
      remaining: "990",
      used: "10",
      change: null,
    });
  });
  it("rechaza recargas ambiguas, fechas vencidas, cambios de plan y montos inválidos sin modificar el registro", async () => {
    await history.observe(base, first);
    const later = new Date(first.getTime() + 1);
    for (const change of [
      { total: "900" },
      { remaining: "1000.000001" },
      { remaining: "-1" },
      { remaining: "1,5" },
      { reset: "2027-11-07T00:00:00Z" },
      { reset: "2026-12-25T19:00:00Z" },
      { reset: "2027-01-07T19:00:00Z" },
      { reset: "2027-01-06T19:00:00" },
    ])
      await expect(
        history.observe({ ...base, ...change }, later),
      ).rejects.toThrow();
    await expect(
      history.observe(base, new Date(first.getTime() - 1)),
    ).rejects.toThrow(/anterior/);
    expect(history.read()).toHaveLength(1);
  });
  it("trata devoluciones como aumentos netos y preserva los microcréditos", async () => {
    await history.observe(base, first);
    const later = new Date(first.getTime() + 1);
    const charged = await history.observe(
      { ...base, remaining: "799.999999" },
      later,
    );
    expect(monthlyReport(charged, later)).toMatchObject({
      used: "200.000001",
      change: -200.000001,
    });
    const refund = new Date(later.getTime() + 1);
    const updated = await history.observe(
      { ...base, remaining: "810" },
      refund,
    );
    expect(monthlyReport(updated, refund)).toMatchObject({
      used: "190",
      change: 10.000001,
    });
  });
  it.each([
    ["200", "80%"],
    ["50", "95%"],
    ["0", "100%"],
  ])("avisa con saldo %s", async (remaining, alert) => {
    const rows = await history.observe({ ...base, remaining }, first);
    expect(monthlyReport(rows, first)).toMatchObject({
      alerts: [expect.stringContaining(alert)],
    });
  });
  it("avisa si quedan créditos por vencer y mantiene los cierres cortos", async () => {
    const check = new Date("2028-03-29T19:00:00Z");
    const rows = await history.observe(
      { ...base, reset: "2028-03-31T19:00:00Z" },
      check,
    );
    expect(monthlyReport(rows, check)).toMatchObject({
      start: "2028-02-29T19:00:00.000Z",
      alerts: [expect.stringContaining("72 horas")],
    });
  });
  it("separa marcas y reservas de cobros liquidados incluso al cruzar el reinicio", async () => {
    const mock = mockCli(root, {
      create: () => [fakeJob],
      job: () => ({ id: fakeJob, job_type: "z_image", status: "completed" }),
    });
    const plan = fixturePlan("historia-nemi");
    const approval = await mock.approve(plan);
    const { attempt } = await mock.workflow.submit(plan, "fondo", approval, {
      brandId: "nemi",
    });
    await mock.workflow.refresh(plan.productionId, attempt);
    const receipt = {
      units: creditUnits("1.75"),
      transactionId: "mock-1",
      by: "Fixture",
      evidence: "prueba",
      settled: true,
    };
    await mock.workflow.recordCharge(
      plan.productionId,
      attempt,
      fakeJob,
      receipt,
    );
    const other = mockCli(root);
    const second = fixturePlan("flujo-satoru");
    await other.workflow.submit(second, "fondo", await other.approve(second), {
      brandId: "satoru-tech",
    });
    expect(mock.ledger.workspaces()).toEqual([fakeWorkspaceKey]);
    const state = mock.ledger.read(fakeWorkspaceKey);
    const start = state.attempts[0]!.createdAt;
    const end = new Date(
      Date.parse(state.attempts[1]!.createdAt) + 1,
    ).toISOString();
    expect(workspaceUsage(state, { start, reset: end })).toMatchObject({
      settled: "1.75",
      pending: "2",
      brands: [
        { brand: "nemi", settled: "1.75", pending: "0" },
        { brand: "satoru-tech", settled: "0", pending: "2" },
      ],
    });
    expect(
      workspaceUsage(state, { start: end, reset: "2100-01-01T00:00:00Z" }),
    ).toMatchObject({ settled: "0", pending: "2" });
    expect(
      workspaceUsage(state, { start: "2000-01-01T00:00:00Z", reset: start }),
    ).toMatchObject({ settled: "0", pending: "0" });
  });
  it("genera el informe y relee sin sesión de proveedor ni duplicados", () => {
    const run = (...args: string[]) =>
      JSON.parse(
        execFileSync(
          process.execPath,
          [
            join(process.cwd(), "node_modules/tsx/dist/cli.mjs"),
            join(process.cwd(), "scripts/credits.ts"),
            ...args,
            "--json",
          ],
          {
            cwd: root,
            encoding: "utf8",
            env: {
              ...process.env,
              HOME: root,
              USERPROFILE: root,
              VIDEO_FACTORY_HIGGSFIELD_BIN: join(root, "no-cli"),
            },
          },
        ),
      ) as unknown;
    const renewal = new Date(Date.now() + 5 * 86_400_000).toISOString();
    const result = run(
      "observe",
      "--total",
      "1000",
      "--remaining",
      "925.5",
      "--reset",
      renewal,
    );
    expect(result).toMatchObject({
      account: { used: "74.5", remaining: "925.5" },
      workspaces: [],
      recent: [{ remaining: "925.5" }],
    });
    expect(run()).toEqual(result);
    expect(
      readFileSync(join(root, "output/higgsfield/credits.md"), "utf8"),
    ).toContain("925,5 de 1.000");
  });
});
