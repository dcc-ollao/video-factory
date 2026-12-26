import { spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { setTimeout } from "node:timers/promises";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import example from "../docs/examples/higgsfield-plan.json";
import {
  planForProduction,
  planSchema,
  verifyAvailableAssetIds,
} from "../providers/higgsfield/plan";
import {
  balanceUnits,
  creditUnits,
  credits,
  digest,
} from "../providers/higgsfield/units";
import { readBrand } from "../scripts/registry";
import { instantiateTemplate } from "../templates/catalog";
import {
  alternativeWorkspace,
  cleanFixture,
  fakeJob,
  fakeMedia,
  fakeWorkspace,
  fakeWorkspaceKey,
  fixtureModel,
  fixturePlan,
  mockCli,
  tempRoot,
} from "./fixtures/higgsfield";

let root: string;
beforeEach(() => {
  root = tempRoot();
});
afterEach(() => cleanFixture(root, dirname(root)));

const jobCreation = (mock: ReturnType<typeof mockCli>) =>
  mock.calls.filter(
    ({ args }) => args[0] === "generate" && args[1] === "create",
  );
const costRequests = (mock: ReturnType<typeof mockCli>) =>
  mock.calls.filter(({ args }) => args[0] === "generate" && args[1] === "cost");
const asset = "fondo";
const prod = "higgsfield-test";

describe("regla de gasto de los reels", () => {
  const user = {
    by: "Persona de prueba",
    evidence: "Autorizo 2 créditos de Higgsfield",
    max: creditUnits("2"),
  };
  function sceneOf(plan: ReturnType<typeof fixturePlan>) {
    const scene = plan.scenes[0]!;
    if (scene.mode === "local") throw new Error("Falta toma de prueba");
    return scene;
  }

  it("exige revisar Unlimited y comparar modelos distintos antes de transmitir el prompt", () => {
    const mock = mockCli(root);
    const plan = fixturePlan();
    const scene = sceneOf(plan);
    const demo = planSchema.parse(example);
    expect(() => mock.workflow.quote(demo)).toThrow(/Unlimited/);
    scene.pricing!.alternatives[0]!.model = scene.model;
    expect(() => mock.workflow.quote(plan)).toThrow(/distintos/);
    delete scene.pricing;
    expect(() => mock.workflow.quote(plan)).toThrow(/Unlimited/);
    expect(costRequests(mock)).toHaveLength(0);
    expect(jobCreation(mock)).toHaveLength(0);
  });

  it("exige igual duración y obtiene el precio real de cada modelo antes de justificar la opción cara", async () => {
    const mock = mockCli(root, {
      quote: (model) => ({ credits: model === "fixture_video" ? 2 : 1 }),
    });
    const plan = fixturePlan(prod, "video");
    const scene = sceneOf(plan);
    scene.pricing!.alternatives[0]!.parameters.duration = 4;
    expect(() => mock.workflow.quote(plan)).toThrow(/duration/);
    scene.pricing!.alternatives[0]!.parameters.duration = 5;
    scene.pricing!.alternatives[0]!.parameters.generate_audio = true;
    expect(() => mock.workflow.quote(plan)).toThrow(/audio/);
    scene.pricing!.alternatives[0]!.parameters.generate_audio = false;
    const { ticket } = mock.workflow.quote(plan);
    expect(costRequests(mock).map((call) => call.args[2])).toEqual([
      "fixture_video",
      "video_alternative",
    ]);
    expect(ticket.resources[0]?.alternatives).toEqual([
      { model: "video_alternative", estimate: creditUnits(1) },
    ]);
    await expect(mock.workflow.approve(plan, ticket, user)).rejects.toThrow(
      /más caro/,
    );
    scene.pricing!.justification =
      "La otra opción pierde la continuidad del personaje.";
    await expect(
      mock.workflow.approve(plan, mock.workflow.quote(plan).ticket, user),
    ).resolves.toBeTypeOf("string");
    expect(jobCreation(mock)).toHaveLength(0);
  });

  it("bloquea la CLI de pago si hay Unlimited apto y también el cambio de cero a un crédito", async () => {
    let price = 1;
    const mock = mockCli(root, { quote: () => ({ credits: price }) });
    const plan = fixturePlan();
    sceneOf(plan).pricing!.unlimited = "available";
    await expect(mock.approve(plan)).rejects.toThrow(/Unlimited/);
    price = 0;
    const approved = await mock.workflow.approve(
      plan,
      mock.workflow.quote(plan).ticket,
      {
        by: "Operador",
        evidence: "Permiso de uso gratuito",
        max: 0,
      },
    );
    price = 1;
    await expect(mock.workflow.submit(plan, asset, approved)).rejects.toThrow(
      /límite/,
    );
    expect(jobCreation(mock)).toHaveLength(0);
  });

  it("rechaza la aprobación creativa, la del agente, menciones, negativas, otro monto y otro proveedor", async () => {
    const mock = mockCli(root);
    const plan = fixturePlan();
    const { ticket } = mock.workflow.quote(plan);
    for (const evidence of [
      "Dale",
      "Apruebo la dirección creativa. Créalo con ElevenLabs y Higgsfield.",
      "Se presupuestaron 2 créditos",
      "No autorizo 2 créditos",
      "¿Autorizo 2 créditos?",
      "Autorizo 2 créditos si me muestras el piloto",
      "Autorizo 20 créditos",
      "Autorizo 2 créditos de ElevenLabs",
    ]) {
      await expect(
        mock.workflow.approve(plan, ticket, { ...user, evidence }),
      ).rejects.toThrow(/literal/);
    }
    await expect(
      mock.workflow.approve(plan, ticket, {
        ...user,
        by: "Codex · registro del encargo",
      }),
    ).rejects.toThrow(/literal/);
    expect(mock.ledger.read(fakeWorkspaceKey).approvals).toHaveLength(0);
    expect(jobCreation(mock)).toHaveLength(0);
  });

  it("comprueba decimales y el precio individual incluso si sobra presupuesto", async () => {
    let price = 1.5;
    const mock = mockCli(root, { quote: () => ({ credits: price }) });
    const plan = fixturePlan();
    const { ticket } = mock.workflow.quote(plan);
    const input = {
      ...user,
      max: creditUnits("2.5"),
      evidence: "Apruebo hasta 2,5 créditos",
    };
    const approved = await mock.workflow.approve(plan, ticket, input);
    await expect(mock.workflow.approve(plan, ticket, input)).rejects.toThrow(
      /ya usada/,
    );
    price = 1.500001;
    await expect(mock.workflow.submit(plan, asset, approved)).rejects.toThrow(
      /límite/,
    );
    expect(jobCreation(mock)).toHaveLength(0);
  });

  it("mantiene el historial y bloquea permisos anteriores o editados", async () => {
    const mock = mockCli(root);
    const plan = fixturePlan();
    const approved = await mock.approve(plan);
    await mock.ledger.locked(fakeWorkspaceKey, (state, save) => {
      state.approvals[0]!.evidence = "Dale";
      save();
    });
    await expect(mock.workflow.submit(plan, asset, approved)).rejects.toThrow(
      /aprobación/,
    );
    await mock.ledger.locked(fakeWorkspaceKey, (state, save) => {
      const old = state.approvals[0]!;
      delete old.approvedCredits;
      delete old.quote.priorCommitments;
      delete old.quote.resources[0]!.alternatives;
      delete old.quote.resources[0]!.previousAttempt;
      save();
    });
    await expect(mock.workflow.submit(plan, asset, approved)).rejects.toThrow(
      /aprobación/,
    );
    expect(mock.ledger.read(fakeWorkspaceKey).approvals).toHaveLength(1);
    expect(jobCreation(mock)).toHaveLength(0);
  });

  it("permite el lote autorizado sin sumar alternativas ni repetir recursos", async () => {
    const mock = mockCli(root);
    const plan = fixturePlan();
    plan.scenes[1] = {
      ...sceneOf(plan),
      sceneId: "resultado",
      assetId: "cierre",
    };
    const { ticket } = mock.workflow.quote(plan);
    expect(costRequests(mock)).toHaveLength(4);
    await expect(mock.workflow.approve(plan, ticket, user)).rejects.toThrow(
      /no cubre/,
    );
    const approval = await mock.workflow.approve(plan, ticket, {
      by: user.by,
      max: creditUnits(4),
      evidence: "Gasta los 4 créditos",
    });
    await mock.workflow.submit(plan, asset, approval);
    await mock.workflow.submit(plan, "cierre", approval);
    await expect(
      mock.workflow.submit(plan, "cierre", approval),
    ).rejects.toThrow(/intento/);
    expect(jobCreation(mock).map((c) => c.args[2])).toEqual([
      "z_image",
      "z_image",
    ]);
  });

  it("un reintento necesita una nueva cotización y aprobación por el monto adicional aunque sobre saldo", async () => {
    const jobs = [fakeJob, fakeMedia];
    const mock = mockCli(root, {
      job: () => ({ id: fakeJob, status: "failed", job_type: "z_image" }),
      create: () => [jobs.shift()],
    });
    const plan = fixturePlan();
    const first = await mock.approve(plan, "10");
    const { attempt } = await mock.workflow.submit(plan, asset, first);
    await mock.workflow.refresh(prod, attempt);
    await expect(
      mock.workflow.submit(plan, asset, first, { retry: attempt }),
    ).rejects.toThrow(/reintentos/);
    const { ticket } = mock.workflow.quote(plan);
    expect(ticket.priorCommitments).toBe(creditUnits(2));
    await expect(mock.workflow.approve(plan, ticket, user)).rejects.toThrow(
      /no cubre/,
    );
    const second = await mock.workflow.approve(plan, ticket, {
      ...user,
      max: creditUnits(4),
    });
    await mock.workflow.submit(plan, asset, second, { retry: attempt });
    expect(jobCreation(mock)).toHaveLength(2);
  });
});

describe("control de créditos Higgsfield", () => {
  it("bloquea cotización y recotización si caduca la aceptación creativa", async () => {
    const mock = mockCli(root);
    const changed = () => {
      throw new Error("Storyboard obsoleto");
    };
    expect(() => mock.workflow.quote(fixturePlan(), changed)).toThrow(
      /obsoleto/,
    );
    expect(costRequests(mock)).toHaveLength(0);
    const approval = await mock.approve();
    const before = costRequests(mock).length;
    await expect(
      mock.workflow.submit(fixturePlan(), "fondo", approval, {
        verifyCreative: changed,
      }),
    ).rejects.toThrow(/obsoleto/);
    expect(costRequests(mock)).toHaveLength(before);
    expect(jobCreation(mock)).toHaveLength(0);
  });
  it("valida el ejemplo documentado contra todas las escenas de la plantilla", () => {
    const production = instantiateTemplate({
      id: example.productionId,
      template: "product-demo",
      brand: readBrand("video-factory"),
    });
    const plan = planForProduction(example, production);
    expect(plan.scenes.map(({ sceneId, mode }) => [sceneId, mode])).toEqual([
      ["demo", "hybrid"],
      ["resultado", "local"],
    ]);
  });

  it("usa unidades exactas para la cotización y aproxima el saldo del workspace hacia abajo", () => {
    expect(creditUnits("0.15") + creditUnits("0.35")).toBe(creditUnits("0.5"));
    expect(credits(balanceUnits(211.00999450683594))).toBe("211.009994");
    expect(() => creditUnits("0.1234567")).toThrow(/seis decimales/);
    expect(credits(creditUnits("9007199254.740991"))).toBe("9007199254.740991");
    expect(() => creditUnits("9007199254.740992")).toThrow(/rango/);
  });

  it("no envía sin aprobación vigente del plan exacto y del workspace", async () => {
    let selected = fakeWorkspace;
    const mock = mockCli(root, { workspace: () => selected });
    const plan = fixturePlan();
    await expect(
      mock.workflow.submit(plan, asset, "f".repeat(64)),
    ).rejects.toThrow(/aprobación/);
    const approved = await mock.approve(plan);
    const edited = fixturePlan();
    edited.scenes[0]!.continuity = "Otro concepto";
    await expect(mock.workflow.submit(edited, asset, approved)).rejects.toThrow(
      /aprobación/,
    );
    selected = alternativeWorkspace;
    await expect(mock.workflow.submit(plan, asset, approved)).rejects.toThrow(
      /aprobación/,
    );
    expect(jobCreation(mock)).toHaveLength(0);
  });

  it("rechaza el precio subido, saldo insuficiente y una cotización desconocida", async () => {
    let estimate: unknown = { credits: 2 };
    let balance = 100;
    const mock = mockCli(root, {
      quote: () => estimate,
      balance: () => balance,
    });
    const plan = fixturePlan();
    const approved = await mock.approve(plan, "2");
    estimate = { credits: 2.000001 };
    await expect(mock.workflow.submit(plan, asset, approved)).rejects.toThrow(
      /límite aprobado/,
    );
    estimate = { credits: 2 };
    balance = 1.999999;
    await expect(mock.workflow.submit(plan, asset, approved)).rejects.toThrow(
      /Saldo insuficiente/,
    );
    estimate = { credits: null };
    await expect(mock.workflow.submit(plan, asset, approved)).rejects.toThrow(
      /incompatibles/,
    );
    estimate = { credits: 2, adjustments: [{ param: "resolution" }] };
    await expect(mock.workflow.submit(plan, asset, approved)).rejects.toThrow(
      /incompatibles/,
    );
    expect(jobCreation(mock)).toHaveLength(0);
  });

  it("bloquea referencias sin alcance antes de cotizar y solo pasa UUIDs autorizados", () => {
    const mock = mockCli(root);
    const plan = fixturePlan();
    const scene = plan.scenes[0]!;
    if (scene.mode === "local") throw new Error("Fixture sin generación.");
    expect(() =>
      planSchema.parse({
        ...plan,
        scenes: [
          {
            ...scene,
            references: [{ role: "image_references", id: "./privado.png" }],
          },
        ],
      }),
    ).toThrow();
    expect(() =>
      planSchema.parse({
        ...plan,
        scenes: [
          {
            ...scene,
            references: [{ role: "image_references", id: fakeMedia }],
          },
        ],
      }),
    ).toThrow();
    expect(() =>
      planSchema.parse({
        ...plan,
        scenes: [{ ...scene, prompt: "@./privado.txt" }],
      }),
    ).toThrow();
    expect(() =>
      planSchema.parse({
        ...plan,
        scenes: [
          { ...scene, parameters: { image_references: "./privado.png" } },
        ],
      }),
    ).toThrow();
    scene.references = [
      {
        role: "image_references",
        id: fakeMedia,
        authorization: {
          workspace: digest(alternativeWorkspace),
          by: "Operador",
          evidence: "permiso-1",
        },
      },
    ];
    expect(() => mock.workflow.quote(plan)).toThrow(
      /autorización de referencia/,
    );
    expect(costRequests(mock)).toHaveLength(0);
    scene.references[0]!.authorization.workspace = fakeWorkspaceKey;
    mock.workflow.quote(plan);
    expect(costRequests(mock)[0]).toEqual({
      args: [
        "generate",
        "cost",
        "z_image",
        "--prompt=Public fixture prompt",
        "--aspect_ratio=16:9",
        "--image-references=" + fakeMedia,
      ],
      workspace: fakeWorkspace,
    });
    expect(jobCreation(mock)).toHaveLength(0);
  });

  it("vuelve a verificar el esquema efectivo antes de crear", async () => {
    let current = fixtureModel("image");
    const mock = mockCli(root, { model: () => current });
    const plan = fixturePlan();
    const approved = await mock.approve(plan);
    current = {
      ...current,
      rules: [{ cel: "true", message: "Different schema" }],
    };
    await expect(mock.workflow.submit(plan, asset, approved)).rejects.toThrow(
      /esquema/,
    );
    expect(jobCreation(mock)).toHaveLength(0);
  });

  it("descarta formatos incompatibles y recursos cuyo ID ya está en el montaje", async () => {
    const plan = fixturePlan(prod, "video");
    const request = plan.scenes[0]!;
    if (request.mode === "local") throw new Error("Fixture sin generación.");
    request.parameters.output_format = "webm";
    const mock = mockCli(root, {
      model: (kind) => {
        const model = fixtureModel(kind);
        model.params.push({
          name: "output_format",
          type: "string",
          required: false,
          default: "mp4",
          enum: ["mp4", "webm"],
        });
        return model;
      },
    });
    expect(() => mock.workflow.quote(plan)).toThrow(/formato de salida/);
    expect(costRequests(mock)).toHaveLength(0);
    request.parameters.output_format = "mp4";
    const approved = await mock.approve(plan);
    const production = instantiateTemplate({
      id: prod,
      template: "product-demo",
      brand: readBrand("video-factory"),
    });
    production.assets.push({
      id: asset,
      file: "captura.png",
      kind: "image",
      provenance: {
        provider: "local",
        source: "Captura fixture",
        license: "Fixture",
      },
    });
    const verifyAvailable = () => verifyAvailableAssetIds(production, [asset]);
    expect(verifyAvailable).toThrow(/ya existe en el manifest/);
    await expect(
      mock.workflow.submit(plan, asset, approved, { verifyAvailable }),
    ).rejects.toThrow(/ya existe en el manifest/);
    expect(jobCreation(mock)).toHaveLength(0);
  });

  it("persiste la reserva antes de crear y bloquea nuevos envíos si se pierde la respuesta", async () => {
    let payload: unknown;
    const mock = mockCli(root, {
      create: () => {
        const saved = mock.ledger.read(fakeWorkspaceKey).attempts[0];
        expect(saved?.submission.state).toBe("reserved");
        expect(saved?.estimate).toBe(creditUnits("2"));
        expect(saved?.confirmed).toBeNull();
        throw new Error("Respuesta perdida");
      },
      job: () => payload,
    });
    const plan = fixturePlan();
    const approved = await mock.approve(plan);
    const other = fixturePlan("otra-produccion");
    const otherApproval = await mock.approve(other);
    await expect(mock.workflow.submit(plan, asset, approved)).rejects.toThrow(
      /resultado desconocido/,
    );
    const attempt = mock.ledger.read(fakeWorkspaceKey).attempts[0]!;
    expect(attempt.submission.state).toBe("unknown");
    await expect(
      mock.workflow.submit(plan, asset, approved, { retry: attempt.id }),
    ).rejects.toThrow(/estado desconocido/);
    await expect(
      mock.workflow.submit(other, asset, otherApproval),
    ).rejects.toThrow(/estado desconocido/);
    const operator = { by: "Fixture operator", evidence: "fixture-recovery" };
    payload = {
      id: fakeJob,
      job_type: "z_image",
      status: "in_progress",
      created_at: attempt.createdAt,
      params: { ...attempt.effective, aspect_ratio: "9:16" },
    };
    await expect(
      mock.workflow.recover(prod, attempt.id, fakeJob, operator),
    ).rejects.toThrow(/evidencia suficiente/);
    payload = { ...(payload as object), params: attempt.effective };
    await expect(
      mock.workflow.recover(prod, attempt.id, fakeJob, operator),
    ).resolves.toMatchObject({
      job: fakeJob,
      status: "in_progress",
    });
    await expect(
      mock.workflow.submit(plan, asset, approved, { retry: attempt.id }),
    ).rejects.toThrow(/fallo terminal/);
    expect(jobCreation(mock)).toHaveLength(1);
  });

  it("mantiene las reservas de intentos y distingue recibos declarados de cotizaciones", async () => {
    let status = "in_progress";
    const mock = mockCli(root, {
      create: () => [fakeJob],
      job: () => ({ id: fakeJob, job_type: "z_image", status }),
    });
    const plan = fixturePlan();
    const approved = await mock.approve(plan, "4");
    const { attempt } = await mock.workflow.submit(plan, asset, approved);
    expect((await mock.workflow.refresh(prod, attempt)).confirmed).toBeNull();
    status = "failed";
    await mock.workflow.refresh(prod, attempt);
    const receipt = {
      units: creditUnits("3"),
      transactionId: "fixture-transaction",
      by: "Operador",
      evidence: "fixture-receipt",
    };
    await expect(
      mock.workflow.recordCharge(prod, attempt, fakeMedia, receipt),
    ).rejects.toThrow(/trabajo exacto/);
    await mock.workflow.recordCharge(prod, attempt, fakeJob, receipt);
    expect(mock.workflow.summary(prod)).toMatchObject({
      committed: creditUnits("3"),
      attempts: [
        {
          estimate: creditUnits("2"),
          confirmed: { units: creditUnits("3"), source: "operator-receipt" },
        },
      ],
    });
    expect(mock.workflow.summary(prod).reserved).toBe(creditUnits("3"));
    await mock.workflow.recordCharge(prod, attempt, fakeJob, {
      ...receipt,
      settled: true,
    });
    expect(mock.workflow.summary(prod)).toMatchObject({
      committed: creditUnits("3"),
      reserved: 0,
    });
    await expect(
      mock.workflow.submit(plan, asset, approved, { retry: attempt }),
    ).rejects.toThrow(/límite aprobado/);
    expect(jobCreation(mock)).toHaveLength(1);
  });

  it("bloquea un segundo proceso que intenta generar en el mismo workspace desde otra producción", async () => {
    const mock = mockCli(root);
    const first = await mock.approve(fixturePlan());
    const second = await mock.approve(fixturePlan("otra-produccion"));
    const start = (production: string, approval: string) =>
      new Promise<{ code: number | null; stderr: string }>(
        (resolveChild, reject) => {
          const child = spawn(
            process.execPath,
            [
              "--import",
              "tsx",
              "tests/fixtures/higgsfield-concurrency.ts",
              root,
              production,
              approval,
            ],
            {
              cwd: resolve("."),
              windowsHide: true,
              stdio: ["ignore", "ignore", "pipe"],
            },
          );
          let stderr = "";
          child.stderr?.on("data", (chunk: Buffer) => {
            stderr += chunk.toString();
          });
          child.once("error", reject);
          child.once("close", (code) => resolveChild({ code, stderr }));
        },
      );
    const processOne = start(prod, first);
    try {
      const marker = join(root, "dispatched-" + prod);
      for (let checks = 0; !existsSync(marker) && checks < 100; checks++)
        await setTimeout(50);
      expect(existsSync(marker)).toBe(true);
      expect(await start("otra-produccion", second)).toMatchObject({
        code: 1,
        stderr: expect.stringMatching(/operación Higgsfield pendiente/),
      });
      expect(existsSync(join(root, "dispatched-otra-produccion"))).toBe(false);
    } finally {
      writeFileSync(join(root, "release"), "fixture");
      expect(await processOne).toMatchObject({ code: 0 });
    }
    expect(mock.ledger.read(fakeWorkspaceKey).attempts).toHaveLength(1);
  }, 15_000);
});
