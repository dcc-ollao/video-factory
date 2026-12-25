import "@fontsource-variable/manrope/wght.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import { Fragment } from "react";
import { Composition, Folder, type CalculateMetadataFunction } from "remotion";
import { ProductionVideo } from "./compositions/Production";
import {
  brandSchema,
  productionPropsSchema,
  productionSchema,
  templateNames,
  type Brand,
  type Production,
  type ProductionProps,
} from "./contracts/schemas";
import {
  sceneCompositionId,
  templateCompositionId,
} from "./contracts/timeline";
import { instantiateTemplate } from "../templates/catalog";

declare const require: {
  context: (
    folder: string,
    nested: boolean,
    pattern: RegExp,
  ) => {
    (key: string): unknown;
    keys: () => string[];
  };
};

const brandFiles = require.context("../brands", true, /^\.\/[^/]+\/kit\.json$/);
const productionFiles = require.context(
  "../productions",
  true,
  /^\.\/[^/]+\/manifest\.json$/,
);
const brands = new Map<string, Brand>(
  brandFiles.keys().map((key) => {
    const brand = brandSchema.parse(brandFiles(key));
    return [brand.id, brand];
  }),
);
const productions = productionFiles
  .keys()
  .map((key) => productionSchema.parse(productionFiles(key)));
const demo = brandSchema.parse(brands.get("video-factory"));
const examples = templateNames.map((template) => ({
  id: templateCompositionId(template),
  production: instantiateTemplate({
    id: `example-${template}`,
    template,
    brand: demo,
  }),
}));

const metadata: CalculateMetadataFunction<ProductionProps> = ({ props }) => {
  const { production, sceneId } = productionPropsSchema.parse(props);
  return {
    ...production.resolution,
    fps: production.fps,
    durationInFrames:
      production.scenes.find((scene) => scene.id === sceneId)?.durationFrames ??
      production.durationFrames,
  };
};

function registration(
  production: Production,
  sceneId?: string,
  alternativeId?: string,
) {
  const brand = brands.get(production.brandId);
  const props = productionPropsSchema.parse({ production, brand, sceneId });
  const id =
    alternativeId ??
    (sceneId ? sceneCompositionId(production.id, sceneId) : production.id);
  return (
    <Composition
      key={id}
      id={id}
      component={ProductionVideo}
      calculateMetadata={metadata}
      defaultProps={props}
      {...production.resolution}
      fps={production.fps}
      durationInFrames={
        production.scenes.find((scene) => scene.id === sceneId)
          ?.durationFrames ?? production.durationFrames
      }
    />
  );
}

export function RemotionRoot() {
  return (
    <>
      <Folder name="Producciones">
        {productions.map((production) => (
          <Fragment key={production.id}>
            {registration(production)}
            <Folder name={`${production.id}-escenas`}>
              {production.scenes.map((scene) =>
                registration(production, scene.id),
              )}
            </Folder>
          </Fragment>
        ))}
      </Folder>
      <Folder name="Plantillas">
        {examples.map(({ id, production }) =>
          registration(production, undefined, id),
        )}
      </Folder>
    </>
  );
}
