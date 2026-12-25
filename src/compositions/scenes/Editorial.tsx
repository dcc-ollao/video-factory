import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Aperture } from "../../components/Aperture";
import { palette, useStage } from "../../components/Stage";
import {
  Eyebrow,
  KineticHeadline,
  SupportingCopy,
} from "../../components/Typography";
import { VisualAsset } from "../../components/VisualAsset";
import { ramp } from "../../animation/motion";
import type { SceneProps } from "./types";

export function Editorial({ brand, production, scene, asset }: SceneProps) {
  const stage = useStage(production);
  const { unit, availableHeight, availableWidth, split, captionSpace } = stage;
  const colors = palette(brand, scene.theme);
  const kinetic = scene.kind === "type";
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cross = ramp(frame, 0, fps * 1.3);
  const width = availableWidth * (split && asset ? 0.55 : 1);
  const lens = Math.min(
    availableWidth * (split ? 0.58 : 0.98),
    availableHeight * (split ? 1.1 : 0.64),
  );
  return (
    <>
      <Eyebrow label={scene.label} unit={unit} color={colors.signal} />
      <div
        style={{
          position: "absolute",
          width: lens,
          height: lens,
          right: split ? "-2%" : "-1%",
          top: split ? "3%" : kinetic ? "31%" : "37%",
          opacity: asset ? 1 : kinetic ? 0.48 : 1,
        }}
      >
        {asset ? (
          <VisualAsset asset={asset} productionId={production.id} />
        ) : (
          <Aperture color={colors.signal} outline={kinetic} />
        )}
      </div>
      {kinetic && (
        <AbsoluteFill
          aria-hidden
          style={{ pointerEvents: "none", overflow: "visible" }}
        >
          <div
            style={{
              position: "absolute",
              width: "108%",
              left: "-4%",
              height: 1.5 * unit,
              top: `${82 - cross * 7}%`,
              background: colors.fg,
              opacity: 0.65,
            }}
          />
        </AbsoluteFill>
      )}
      <div
        style={{
          position: "absolute",
          top: split ? "23%" : kinetic ? "27%" : "12%",
          left: 0,
        }}
      >
        <KineticHeadline
          lines={scene.headline}
          width={width}
          maxSize={Math.min(
            (kinetic ? 224 : 191) * unit,
            availableHeight / (scene.headline.length * 2 + 1),
          )}
          motion={kinetic ? "word" : "line"}
          lead={kinetic ? 0 : 0.22}
        />
      </div>
      <SupportingCopy
        text={scene.copy}
        unit={unit}
        style={{
          position: "absolute",
          bottom: 22 * unit + captionSpace,
          left: 0,
          maxWidth: width * (split ? 0.48 : 0.94),
        }}
      />
    </>
  );
}
