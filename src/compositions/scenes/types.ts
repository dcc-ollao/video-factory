import type { Asset, Brand, Production, Scene } from "../../contracts/schemas";

export type SceneProps = {
  brand: Brand;
  production: Production;
  scene: Scene;
  asset?: Asset;
};
