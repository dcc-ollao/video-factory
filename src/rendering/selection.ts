import type { Production } from "../contracts/schemas";
import {
  getTimeline,
  sceneCompositionId,
  type FrameRange,
} from "../contracts/timeline";

export function selectFrames(
  production: Production,
  options: { scene?: string; frames?: string },
) {
  const scene = options.scene
    ? getTimeline(production).find(({ scene }) => scene.id === options.scene)
    : undefined;
  if (options.scene && !scene)
    throw new Error(`Escena desconocida: ${options.scene}.`);
  const duration = scene?.scene.durationFrames ?? production.durationFrames;
  const offset = scene?.range[0] ?? 0;
  let frames: FrameRange = [0, duration - 1];
  if (options.frames !== undefined) {
    if (!/^\d+-\d+$/.test(options.frames))
      throw new Error("Los fotogramas deben tener la forma INICIO-FIN.");
    const [start, end] = options.frames.split("-").map(Number);
    if (
      start === undefined ||
      end === undefined ||
      start > end ||
      end >= duration
    ) {
      throw new Error(
        `Rango inválido. Usa fotogramas entre 0 y ${duration - 1}, ambos incluidos.`,
      );
    }
    frames = [start, end];
  }
  const composition = scene
    ? sceneCompositionId(production.id, scene.scene.id)
    : production.id;
  const stem =
    options.frames === undefined
      ? composition
      : `${composition}--frames-${frames[0]}-${frames[1]}`;
  return {
    composition,
    stem,
    duration,
    frames,
    offset,
    frameCount: frames[1] - frames[0] + 1,
  };
}

export type Selection = ReturnType<typeof selectFrames>;
