import { Video } from "@remotion/media";
import { AbsoluteFill, Img, staticFile } from "remotion";
import type { Asset } from "../contracts/schemas";

export const productionAssetUrl = (id: string, file: string) =>
  staticFile(`productions/${id}/${file}`);
export const brandAssetUrl = (id: string, file: string) =>
  staticFile(`brands/${id}/${file}`);

export function VisualAsset({
  asset,
  productionId,
  fit = "cover",
}: {
  asset: Asset;
  productionId: string;
  fit?: "cover" | "contain";
}) {
  const src = productionAssetUrl(productionId, asset.file);
  const style = { width: "100%", height: "100%", objectFit: fit } as const;
  return (
    <AbsoluteFill>
      {asset.kind === "video" ? (
        <Video
          src={src}
          muted
          objectFit={fit}
          style={{ width: "100%", height: "100%" }}
        />
      ) : (
        <Img src={src} style={style} />
      )}
    </AbsoluteFill>
  );
}
