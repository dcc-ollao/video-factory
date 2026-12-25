import { Aperture } from "../../components/Aperture";
import { Metrics } from "../../components/Metrics";
import { palette, useStage } from "../../components/Stage";
import { Eyebrow, KineticHeadline } from "../../components/Typography";
import { VisualAsset } from "../../components/VisualAsset";
import type { SceneProps } from "./types";

export function Data({ brand, production, scene, asset }: SceneProps) {
  const { unit, split, availableWidth, availableHeight, captionSpace } =
    useStage(production);
  const colors = palette(brand, scene.theme);
  const width = availableWidth * (split ? 0.52 : 1);
  const lens = Math.min(
    availableWidth * (split ? 0.43 : 0.65),
    availableHeight * (split ? 0.84 : 0.53),
  );
  return (
    <>
      <Eyebrow label={scene.label} unit={unit} color={colors.signal} />
      <div
        style={{
          position: "absolute",
          width: lens,
          height: lens,
          right: split ? "4%" : "50%",
          translate: split ? undefined : "50% 0",
          top: split ? "10%" : `calc(51% - ${lens / 2}px)`,
        }}
      >
        {asset ? (
          <VisualAsset asset={asset} productionId={production.id} />
        ) : (
          <Aperture color={colors.signal} variant="signal" outline />
        )}
      </div>
      <div style={{ position: "absolute", top: split ? "16%" : "9%", left: 0 }}>
        <KineticHeadline
          lines={scene.headline}
          width={width}
          maxSize={Math.min(
            125 * unit,
            availableHeight / (scene.headline.length * (split ? 3 : 4.5)),
          )}
        />
      </div>
      {scene.metrics && (
        <div
          style={{
            position: "absolute",
            bottom: 22 * unit + captionSpace,
            left: 0,
            width,
          }}
        >
          <Metrics items={scene.metrics} unit={unit} color={colors.signal} />
        </div>
      )}
    </>
  );
}
