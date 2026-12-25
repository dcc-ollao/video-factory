import type { Production, TemplateName } from "./schemas";

export type FrameRange = [start: number, end: number];

export const getTimeline = ({ scenes }: Pick<Production, "scenes">) => {
  let start = 0;
  return scenes.map((scene) => {
    const end = start + scene.durationFrames - 1;
    const overlap = scene.transition?.durationFrames ?? 0;
    const item = {
      scene,
      range: [start, end] as FrameRange,
      transitionStart: overlap ? end - overlap + 1 : null,
    };
    start = end + 1 - overlap;
    return item;
  });
};

export const sceneCompositionId = (id: string, sceneId: string) =>
  `${id}--${sceneId}`;

export const templateCompositionId = (template: TemplateName) =>
  `example--template--${template}`;

export const getReviewFrames = (production: Production) => {
  const frames = new Set<number>();
  for (const {
    range: [start, end],
    transitionStart,
  } of getTimeline(production)) {
    const length = end - start;
    for (const position of [0.22, 0.55, 0.8])
      frames.add(start + Math.round(length * position));
    if (transitionStart === null && end + 1 < production.durationFrames) {
      frames.add(end);
      frames.add(end + 1);
    } else if (transitionStart !== null) {
      frames.add(Math.max(0, transitionStart - 1));
      frames.add(Math.round((transitionStart + end) / 2));
      frames.add(Math.min(production.durationFrames - 1, end + 1));
    }
  }
  for (const cue of production.captions) {
    frames.add(cue.startFrame);
    frames.add(cue.endFrame - 1);
  }
  frames.add(0);
  frames.add(production.durationFrames - 1);
  return [...frames].sort((left, right) => left - right);
};
