export const formatNames = [
  "vertical",
  "horizontal",
  "square",
  "feed",
  "uhd",
] as const;
export const frameRates = [24, 25, 30, 60] as const;
export type Format = (typeof formatNames)[number];

export const formats = {
  vertical: {
    width: 1080,
    height: 1920,
    safe: { top: 180, right: 126, bottom: 300, left: 92 },
  },
  horizontal: {
    width: 1920,
    height: 1080,
    safe: { top: 80, right: 110, bottom: 96, left: 110 },
  },
  square: {
    width: 1080,
    height: 1080,
    safe: { top: 88, right: 88, bottom: 110, left: 88 },
  },
  feed: {
    width: 1080,
    height: 1350,
    safe: { top: 110, right: 92, bottom: 130, left: 92 },
  },
  uhd: {
    width: 3840,
    height: 2160,
    safe: { top: 160, right: 220, bottom: 192, left: 220 },
  },
} satisfies Record<
  Format,
  {
    width: number;
    height: number;
    safe: { top: number; right: number; bottom: number; left: number };
  }
>;

export type Insets = (typeof formats)[Format]["safe"];
