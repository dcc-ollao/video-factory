import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chromium, type Page } from "playwright-core";
import { templateNames } from "../src/contracts/schemas";
import {
  getReviewFrames,
  templateCompositionId,
} from "../src/contracts/timeline";
import { instantiateTemplate } from "../templates/catalog";
import { readBrand, readProduction } from "./registry";

const fileDirectory = join("output", "evidence");
const isLocal = (origin: string) =>
  ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname);

async function goTo(page: Page, root: URL, id: string) {
  const response = await page.goto(new URL(id, root).href, {
    waitUntil: "domcontentloaded",
  });
  if (!response?.ok())
    throw new Error(`Studio no devolvió una respuesta válida para ${id}.`);
  await page.locator("[data-vf-frame]").waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

async function seek(page: Page, frame: number) {
  const preview = page.locator("[data-vf-frame]");
  const current = await preview.getAttribute("data-vf-frame");
  if (current === String(frame)) return;
  const timeline = page.getByRole("region", { name: "Timeline", exact: true });
  await timeline
    .getByRole("button", { name: current ?? "", exact: true })
    .click();
  const field = timeline.getByRole("textbox");
  await field.fill(String(frame));
  await field.press("Enter");
  await page.locator(`[data-vf-frame="${frame}"]`).waitFor();
}

async function inspect(page: Page) {
  return page.locator("[data-vf-frame]").evaluate((preview) => {
    const issues: string[] = [];
    for (const element of preview.querySelectorAll<HTMLElement>(
      "[data-vf-safe]",
    )) {
      const area =
        element.closest<HTMLElement>("[data-vf-safe-area]") ?? preview;
      const box = element.getBoundingClientRect();
      const safe = area.getBoundingClientRect();
      const tolerance = 1;
      if (
        box.left < safe.left - tolerance ||
        box.right > safe.right + tolerance ||
        box.top < safe.top - tolerance ||
        box.bottom > safe.bottom + tolerance
      ) {
        issues.push(`Fuera de área segura: ${element.textContent?.trim()}`);
      }
    }
    for (const element of preview.querySelectorAll<HTMLElement>(
      "[data-vf-fit]",
    )) {
      if (element.scrollWidth > element.clientWidth + 2)
        issues.push(`Desborde horizontal: ${element.textContent?.trim()}`);
    }
    return {
      markedElements: preview.querySelectorAll("[data-vf-safe], [data-vf-fit]")
        .length,
      issues,
    };
  });
}

async function main() {
  const { values } = parseArgs({
    options: {
      url: { type: "string", default: "http://localhost:3000/" },
      production: { type: "string", default: "video-factory-showreel" },
    },
  });
  const base = new URL(values.url);
  if (!isLocal(base.href) || !["http:", "https:"].includes(base.protocol))
    throw new Error("Usa una URL local de Remotion Studio.");
  const production = readProduction(values.production);
  const demo = readBrand("video-factory");
  const browser = await chromium.launch({
    ...(process.env.VF_CHROME_PATH
      ? { executablePath: process.env.VF_CHROME_PATH }
      : { channel: process.platform === "win32" ? "msedge" : "chrome" }),
  });
  mkdirSync(fileDirectory, { recursive: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    page.setDefaultTimeout(8_000);
    const errors: string[] = [];
    const blocked = new Set<string>();
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (["http:", "https:"].includes(url.protocol) && !isLocal(url.href)) {
        blocked.add(url.origin);
        await route.abort();
      } else await route.continue();
    });

    await goTo(page, base, production.id);
    if (production.durationFrames > 1) {
      await page
        .getByRole("button", { name: "Go forward 1 frame", exact: true })
        .click();
      await page.locator('[data-vf-frame="1"]').waitFor();
    }
    const sampled: {
      id: string;
      frame: number;
      markedElements: number;
      issues: string[];
    }[] = [];
    const sample = async (id: string, frame: number) => {
      await seek(page, frame);
      sampled.push({ id, frame, ...(await inspect(page)) });
    };
    for (const frame of getReviewFrames(production))
      await sample(production.id, frame);
    await seek(
      page,
      Math.min(production.durationFrames - 1, Math.round(production.fps * 2.4)),
    );
    await page.screenshot({
      path: join(fileDirectory, `studio-${production.id}.png`),
    });
    for (const template of templateNames) {
      const example = instantiateTemplate({
        id: `example-${template}`,
        template,
        brand: demo,
      });
      const id = templateCompositionId(template);
      await goTo(page, base, id);
      for (const frame of getReviewFrames(example)) await sample(id, frame);
    }
    const findings = sampled.flatMap((sample) =>
      sample.issues.map((issue) => `${sample.id} @ ${sample.frame} — ${issue}`),
    );
    writeFileSync(
      join(fileDirectory, "studio-layout.json"),
      JSON.stringify(
        {
          production: production.id,
          sampled,
          errors,
          blockedOrigins: [...blocked],
        },
        null,
        2,
      ),
    );
    if (errors.length || findings.length)
      throw new Error([...errors, ...findings].join("\n"));
    console.log(
      `Studio OK · avance a un fotograma · ${sampled.length} muestras de composición · cero errores de página o desbordes en elementos marcados.`,
    );
    console.log(`Evidencia: ${join(fileDirectory, "studio-layout.json")}`);
  } finally {
    await browser.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
