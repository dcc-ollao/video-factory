import { Audio } from "@remotion/media";
import { TransitionSeries } from "@remotion/transitions";
import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import {
  NemiScene,
  nemiSceneIds,
} from "../../productions/nemi-tu-tiempo/NemiScene";
import { BrandFonts } from "../components/BrandFonts";
import { Stage } from "../components/Stage";
import { Captions } from "../components/Typography";
import { renderCut } from "../components/Transition";
import { productionAssetUrl } from "../components/VisualAsset";
import type { AudioTrack, ProductionProps, Scene } from "../contracts/schemas";
import { getTimeline } from "../contracts/timeline";
import { Data } from "./scenes/Data";
import { Editorial } from "./scenes/Editorial";
import { Product } from "./scenes/Product";
import { Signature } from "./scenes/Signature";

const sceneComponents = {
  title: Editorial,
  type: Editorial,
  product: Product,
  data: Data,
  end: Signature,
  logo: Signature,
};

function SceneView({
  brand,
  production,
  scene,
}: Omit<ProductionProps, "sceneId"> & { scene: Scene }) {
  const Component = sceneComponents[scene.kind];
  const asset = production.assets.find((item) => item.id === scene.assetIds[0]);
  if (production.id === "nemi-tu-tiempo" && nemiSceneIds.has(scene.id)) {
    return (
      <NemiScene
        brand={brand}
        production={production}
        scene={scene}
        asset={asset}
      />
    );
  }
  return (
    <Stage brand={brand} production={production} scene={scene}>
      <Component
        brand={brand}
        production={production}
        scene={scene}
        asset={asset}
      />
    </Stage>
  );
}

function soundtrack(production: ProductionProps["production"]) {
  const narration = production.narration?.track;
  return narration ? [...production.audio, narration] : production.audio;
}

function Tracks({
  production,
  offset,
  length,
}: {
  production: ProductionProps["production"];
  offset: number;
  length: number;
}) {
  return soundtrack(production).map((track: AudioTrack, index) => {
    const asset = production.assets.find((item) => item.id === track.assetId);
    const from = Math.max(0, track.fromFrame - offset);
    const end = Math.min(
      length,
      track.fromFrame + track.durationFrames - offset,
    );
    if (!asset || end <= from) return null;
    return (
      <Sequence
        key={index}
        from={from}
        durationInFrames={end - from}
        name={asset.id}
      >
        <Audio
          src={productionAssetUrl(production.id, asset.file)}
          volume={track.volume}
          trimBefore={
            (track.trimBefore ?? 0) + Math.max(0, offset - track.fromFrame)
          }
        />
      </Sequence>
    );
  });
}

export function ProductionVideo({
  production,
  brand,
  sceneId,
}: ProductionProps) {
  const frame = useCurrentFrame();
  const isolated = sceneId
    ? getTimeline(production).find(({ scene }) => scene.id === sceneId)
    : undefined;
  return (
    <AbsoluteFill
      data-vf-frame={frame}
      data-vf-production={production.id}
      style={{ background: brand.tokens.ink }}
    >
      <BrandFonts brand={brand} />
      {isolated ? (
        <SceneView
          production={production}
          brand={brand}
          scene={isolated.scene}
        />
      ) : (
        <TransitionSeries>
          {production.scenes.flatMap((scene) => {
            const sequence = (
              <TransitionSeries.Sequence
                key={scene.id}
                name={scene.id}
                durationInFrames={scene.durationFrames}
              >
                <SceneView
                  production={production}
                  brand={brand}
                  scene={scene}
                />
              </TransitionSeries.Sequence>
            );
            if (!scene.transition) return [sequence];
            return [
              sequence,
              renderCut(
                scene.transition.type,
                scene.transition.durationFrames,
                `cut-${scene.id}`,
              ),
            ];
          })}
        </TransitionSeries>
      )}
      <Tracks
        production={production}
        offset={isolated?.range[0] ?? 0}
        length={isolated?.scene.durationFrames ?? production.durationFrames}
      />
      <Captions
        production={production}
        brand={brand}
        offset={isolated?.range[0] ?? 0}
      />
    </AbsoluteFill>
  );
}
