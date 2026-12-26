import type { ComponentType } from "react";
import {
  NemiScene,
  nemiSceneIds,
} from "../productions/nemi-tu-tiempo/NemiScene";
import type { SceneProps } from "./compositions/scenes/types";

// Registro explícito. Ninguna ruta ejecutable procede del manifest o de un encargo.
const extensions = new Map<
  string,
  { ids: ReadonlySet<string>; component: ComponentType<SceneProps> }
>([["nemi-tu-tiempo", { ids: nemiSceneIds, component: NemiScene }]]);
export function sceneExtension(productionId: string, sceneId: string) {
  const extension = extensions.get(productionId);
  return extension?.ids.has(sceneId) ? extension.component : undefined;
}
