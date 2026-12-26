import { ProductCube } from "../../components/ProductCube";
import { Device, ProductIllustration } from "../../components/Device";
import { palette, useStage } from "../../components/Stage";
import {
  Eyebrow,
  KineticHeadline,
  SupportingCopy,
} from "../../components/Typography";
import { VisualAsset } from "../../components/VisualAsset";
import type { SceneProps } from "./types";

export function Product({ brand, production, scene, asset }: SceneProps) {
  const { unit, split, availableWidth, availableHeight, captionSpace } =
    useStage(production);
  const colors = palette(brand, scene.theme);
  const headlineWidth = availableWidth * (split ? 0.43 : 1);
  return (
    <>
      <Eyebrow label={scene.label} unit={unit} color={colors.signal} />
      <div style={{ position: "absolute", top: split ? "23%" : "9%", left: 0 }}>
        <KineticHeadline
          lines={scene.headline}
          width={headlineWidth}
          maxSize={Math.min(
            131 * unit,
            availableHeight / (scene.headline.length * 4.1),
          )}
        />
      </div>
      <div
        style={{
          position: "absolute",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          right: 0,
          width: split ? "55%" : "100%",
          top: split ? "9%" : "34%",
          bottom: split
            ? "8%"
            : `${12 + (captionSpace / availableHeight) * 100}%`,
        }}
      >
        {scene.display === "cube" ? (
          <ProductCube
            brand={brand}
            size={Math.min(
              availableWidth * (split ? 0.26 : 0.47),
              availableHeight * (split ? 0.42 : 0.265),
            )}
          />
        ) : (
          <Device
            type={scene.display ?? "browser"}
            ink={brand.tokens.ink}
            paper={brand.tokens.paper}
            accent={brand.tokens.accent}
          >
            {asset ? (
              <VisualAsset
                asset={asset}
                productionId={production.id}
                fit="contain"
              />
            ) : (
              <ProductIllustration
                ink={brand.tokens.ink}
                paper={brand.tokens.paper}
                accent={brand.tokens.accent}
                value={scene.metrics?.[0]?.value}
              />
            )}
          </Device>
        )}
      </div>
      <SupportingCopy
        text={scene.copy}
        unit={unit}
        style={{
          position: "absolute",
          bottom: 16 * unit + captionSpace,
          left: 0,
          maxWidth: headlineWidth,
        }}
      />
    </>
  );
}
