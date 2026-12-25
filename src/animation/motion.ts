import { Easing, interpolate, spring } from "remotion";

export const editorialEase = Easing.bezier(0.22, 1, 0.36, 1);
export const ramp = (
  frame: number,
  from: number,
  to: number,
  easing = editorialEase,
) =>
  interpolate(frame, [from, to], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });

export const enter = (frame: number, fps: number, delaySeconds = 0) =>
  spring({
    frame: frame - delaySeconds * fps,
    fps,
    config: { damping: 24, mass: 0.85, stiffness: 132 },
    durationInFrames: Math.round(0.8 * fps),
  });

export const camera = (progress: number, amount = 0.16) => ({
  scale: 1 + progress * amount,
  translate: `${progress * -1.3}% ${progress * 2}%`,
  rotate: `${progress * 5}deg`,
});
