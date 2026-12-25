import { chromium, type Page } from "playwright-core";
import type { Production } from "../src/contracts/schemas";
import { getTimeline } from "../src/contracts/timeline";

export function openBrowser() {
  return chromium.launch(
    process.env.VF_CHROME_PATH
      ? { executablePath: process.env.VF_CHROME_PATH }
      : { channel: process.platform === "win32" ? "msedge" : "chrome" },
  );
}

export async function inspectLayout(page: Page) {
  return page.locator("[data-vf-frame]").evaluate(async (preview) => {
    await document.fonts.ready;
    const issues: string[] = [];
    const scenes: Record<string, { safe: string[]; fit: string[] }> =
      Object.create(null);
    let markedElements = 0;
    let caption = "";
    let minFontAt360: number | null = null;
    for (const element of preview.querySelectorAll<HTMLElement>(
      "[data-vf-safe], [data-vf-fit], [data-vf-text]",
    )) {
      const box = element.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      // El título puede estar montado mientras sus líneas siguen invisibles.
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let text = "";
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (
          node.parentElement?.checkVisibility({
            checkOpacity: true,
            checkVisibilityCSS: true,
          })
        )
          text += node.textContent;
      }
      text = text.replace(/\s+/g, " ").trim();
      if (!text) continue;
      markedElements++;
      const style = getComputedStyle(element);
      const px =
        Math.round((3600 * parseFloat(style.fontSize)) / preview.clientWidth) /
        10;
      minFontAt360 = Math.min(minFontAt360 ?? px, px);
      if (
        element.dataset.vfFit === "line" &&
        element.clientHeight -
          parseFloat(style.paddingTop) -
          parseFloat(style.paddingBottom) >
          parseFloat(style.lineHeight) * 1.5
      )
        issues.push(`Línea de título partida: ${text}`);
      const area = element.closest<HTMLElement>("[data-vf-safe-area]");
      const sceneId =
        element.closest<HTMLElement>("[data-vf-scene]")?.dataset.vfScene;
      const data = sceneId
        ? (scenes[sceneId] ??= { safe: [], fit: [] })
        : undefined;
      if (element.hasAttribute("data-vf-caption")) caption = text;
      if (element.matches("[data-vf-safe], [data-vf-text]")) {
        const safe = (area ?? preview).getBoundingClientRect();
        if (sceneId && !area)
          issues.push(`Falta el área segura de ${sceneId}.`);
        if (
          box.left < safe.left - 1 ||
          box.right > safe.right + 1 ||
          box.top < safe.top - 1 ||
          box.bottom > safe.bottom + 1
        )
          issues.push(`Fuera de área segura: ${text}`);
        data?.safe.push(text);
      }
      if (element.scrollWidth > element.clientWidth + 2)
        issues.push(`Desborde horizontal: ${text}`);
      if (
        element.hasAttribute("data-vf-fit") &&
        element.closest("[data-vf-safe]")
      )
        data?.fit.push(text);
    }
    return { markedElements, minFontAt360, scenes, caption, issues };
  });
}

export type LayoutSample = Awaited<ReturnType<typeof inspectLayout>> & {
  frame: number;
  id: string;
};

const normalize = (text: string) => text.replace(/\s+/g, " ").trim();

export function layoutCoverage(
  production: Production,
  id: string,
  samples: LayoutSample[],
) {
  const own = samples.filter((sample) => sample.id === id);
  const issues: string[] = [];
  const timeline = getTimeline(production);
  const scenes = timeline.map(({ scene, range, transitionStart }, index) => {
    // Un fundido no sustituye una muestra propia con el texto visible.
    const start = (timeline[index - 1]?.range[1] ?? -1) + 1;
    const end = transitionStart === null ? range[1] : transitionStart - 1;
    const frames = own
      .filter(({ frame, scenes }) => {
        if (frame < start || frame > end || !Object.hasOwn(scenes, scene.id))
          return false;
        const measured = scenes[scene.id];
        return (
          measured &&
          measured.safe.length > 0 &&
          scene.headline.every((line) =>
            measured.fit.includes(normalize(line)),
          ) &&
          (!scene.copy || measured.safe.includes(normalize(scene.copy)))
        );
      })
      .map(({ frame }) => frame);
    if (!frames.length)
      issues.push(
        `${id} / ${scene.id} sin muestra visible y completa de los textos del manifest.`,
      );
    return { scene: scene.id, frames };
  });
  for (const cue of production.captions) {
    if (
      !own.some(
        (sample) =>
          sample.frame >= cue.startFrame &&
          sample.frame < cue.endFrame &&
          sample.caption === normalize(cue.text),
      )
    )
      issues.push(`${id} sin subtítulo medido en ${cue.startFrame}.`);
  }
  return { id, scenes, issues };
}
