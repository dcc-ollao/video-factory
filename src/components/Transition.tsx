import { AbsoluteFill, Easing } from "remotion";
import {
  TransitionSeries,
  linearTiming,
  type TransitionPresentationComponentProps,
} from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import type { TransitionName } from "../contracts/schemas";

type CutMode = Extract<TransitionName, "mask" | "scale" | "match-cut">;

function OpticalCut({
  children,
  presentationDirection,
  presentationProgress: t,
  passedProps,
}: TransitionPresentationComponentProps<{ mode: CutMode }>) {
  const incoming = presentationDirection === "entering";
  const mode = passedProps.mode;
  if (mode === "match-cut")
    return (
      <AbsoluteFill style={{ opacity: t >= 0.5 === incoming ? 1 : 0 }}>
        {children}
      </AbsoluteFill>
    );
  if (!incoming) return <AbsoluteFill>{children}</AbsoluteFill>;
  if (mode === "mask")
    return (
      <AbsoluteFill
        style={{
          clipPath: `polygon(0 ${120 - t * 140}%, 100% ${100 - t * 120}%, 100% 100%, 0 100%)`,
        }}
      >
        {children}
      </AbsoluteFill>
    );
  return (
    <AbsoluteFill style={{ scale: 0.94 + 0.06 * t, opacity: t }}>
      {children}
    </AbsoluteFill>
  );
}

export function renderCut(type: TransitionName, duration: number, key: string) {
  const timing = cutTiming(duration);
  switch (type) {
    case "fade":
      return (
        <TransitionSeries.Transition
          key={key}
          timing={timing}
          presentation={fade()}
        />
      );
    case "slide":
      return (
        <TransitionSeries.Transition
          key={key}
          timing={timing}
          presentation={slide({ direction: "from-right" })}
        />
      );
    case "wipe":
      return (
        <TransitionSeries.Transition
          key={key}
          timing={timing}
          presentation={wipe({ direction: "from-bottom" })}
        />
      );
    default:
      return (
        <TransitionSeries.Transition
          key={key}
          timing={timing}
          presentation={{ component: OpticalCut, props: { mode: type } }}
        />
      );
  }
}

export const cutTiming = (durationInFrames: number) =>
  linearTiming({ durationInFrames, easing: Easing.bezier(0.65, 0, 0.35, 1) });
