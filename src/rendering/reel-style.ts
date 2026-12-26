import {
  parseStyleReview,
  styleFingerprintInput,
  verifyStyleFingerprint,
  type StyleTarget,
} from "../contracts/reel-style";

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

const guides = require.context("../../brands", true, /^\.\/[^/]+\/reels\.md$/);
const reviews = require.context(
  "../../productions",
  true,
  /^\.\/[^/]+\/reel-review\.json$/,
);

// Para calculateMetadata, incluida cualquier composición derivada con entrada propia.
export async function verifyBundledStyle(production: StyleTarget) {
  const guidePath = `./${production.brandId}/reels.md`;
  const reviewPath = `./${production.id}/reel-review.json`;
  const content = guides.keys().includes(guidePath) ? guides(guidePath) : "";
  const guide = typeof content === "string" ? content : "";
  const review = parseStyleReview(
    production,
    guide,
    reviews.keys().includes(reviewPath) ? reviews(reviewPath) : null,
  );
  const bytes = new TextEncoder().encode(styleFingerprintInput(guide, review));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  verifyStyleFingerprint(
    production,
    review,
    Array.from(new Uint8Array(hash), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join(""),
  );
  return {};
}
