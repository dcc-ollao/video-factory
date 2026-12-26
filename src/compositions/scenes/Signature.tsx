import { Img, useCurrentFrame, useVideoConfig } from "remotion";
import { ramp } from "../../animation/motion";
import { Aperture } from "../../components/Aperture";
import { palette, useStage } from "../../components/Stage";
import {
  Eyebrow,
  KineticHeadline,
  SupportingCopy,
} from "../../components/Typography";
import { VisualAsset, brandAssetUrl } from "../../components/VisualAsset";
import type { SceneProps } from "./types";

export function Signature({ brand, production, scene, asset }: SceneProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { unit, availableWidth, availableHeight, captionSpace } =
    useStage(production);
  const colors = palette(brand, scene.theme);
  const progress = ramp(frame, 0.3 * fps, 1.5 * fps);
  const logo =
    brand.logos.find((item) => item.variant === scene.theme) ?? brand.logos[0];
  const treatment = scene.theme === "paper" ? undefined : logo?.onContrast;
  const size =
    Math.min(availableWidth * 0.65, availableHeight * 0.53) *
    (1 - progress * (logo?.onContrast && !asset ? 0.35 : 0.58));
  const headlineSize = Math.min(
    196 * unit,
    availableHeight / (scene.headline.length * 2.9),
  );
  const headlineTop = availableHeight * 0.52;
  return (
    <>
      <Eyebrow label={scene.label} unit={unit} color={colors.signal} />
      <div
        style={{
          position: "absolute",
          width: size,
          height: size,
          left: "50%",
          top: availableHeight * (0.51 - progress * 0.23),
          translate: "-50% -50%",
          ...(!asset &&
            treatment === "paper" && {
              display: "grid",
              placeItems: "center",
            }),
        }}
      >
        {asset ? (
          <VisualAsset
            asset={asset}
            productionId={production.id}
            fit="contain"
          />
        ) : logo ? (
          <Img
            src={brandAssetUrl(brand.id, logo.file)}
            alt={logo.alt}
            style={{
              width: "100%",
              height: treatment === "paper" ? "auto" : "100%",
              maxHeight: "100%",
              objectFit: "contain",
              filter:
                treatment === "white" ? "brightness(0) invert(1)" : undefined,
              ...(treatment === "paper" && {
                boxSizing: "border-box",
                backgroundColor: brand.tokens.paper,
                padding: "9%",
                borderRadius: size * 0.08,
              }),
            }}
          />
        ) : (
          <Aperture color={colors.signal} grid={false} variant="lockup" />
        )}
      </div>
      <div
        style={{
          position: "absolute",
          top: headlineTop,
          left: 0,
          opacity: ramp(frame, fps * 0.28, fps * 1.1),
        }}
      >
        <KineticHeadline
          lines={scene.headline}
          width={availableWidth}
          maxSize={headlineSize}
          align="center"
        />
      </div>
      <SupportingCopy
        text={scene.copy}
        unit={unit}
        style={{
          opacity: ramp(frame, fps * 0.9, fps * 2),
          position: "absolute",
          bottom: 15 * unit + captionSpace,
          width: "100%",
          textAlign: "center",
        }}
      />
    </>
  );
}
