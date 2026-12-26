import "@fontsource-variable/manrope/wght.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import { Fragment } from "react";
import {
  Composition,
  Folder,
  getRemotionEnvironment,
  type CalculateMetadataFunction,
} from "remotion";
import { needsReelStyle } from "./contracts/reel-style";
import { verifyBundledStyle } from "./rendering/reel-style";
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

function metadata(
  registered: Production,
  sample: boolean,
): CalculateMetadataFunction<ProductionProps> {
  return async ({ props }) => {
    const { production, sceneId } = productionPropsSchema.parse(props);
    if (
      production.id !== registered.id ||
      production.brandId !== registered.brandId
    )
      throw new Error(
        "El ID y la marca deben coincidir con los de la composición registrada.",
      );
    if (needsReelStyle(registered) || needsReelStyle(production)) {
      if (!sample) await verifyBundledStyle(production);
      else if (JSON.stringify(registered) !== JSON.stringify(production))
        throw new Error(
          "Crea una producción y revisa la guía antes de personalizar esta plantilla.",
        );
    }
    return {
      ...production.resolution,
      fps: production.fps,
      durationInFrames:
        production.scenes.find((scene) => scene.id === sceneId)
          ?.durationFrames ?? production.durationFrames,
    };
  };
}

// La lista de composiciones también solicita metadatos en modo render.
// Solo se impide generar fotogramas de la muestra, no consultar el catálogo.
function ReelExample(props: ProductionProps) {
  if (getRemotionEnvironment().isRendering)
    throw new Error(
      "Reel bloqueado · Crea una producción y revisa la guía para exportar la plantilla.",
    );
  return <ProductionVideo {...props} />;
}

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
      component={
        alternativeId && needsReelStyle(production)
          ? ReelExample
          : ProductionVideo
      }
      calculateMetadata={metadata(production, Boolean(alternativeId))}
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
