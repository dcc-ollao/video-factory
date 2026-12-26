import { Config } from "@remotion/cli/config";

Config.setRspack(true);
// Studio y la CLI leen las guías vigentes al compilar, sin copiar planes privados.
Config.overrideBundlerConfig((config) => ({
  ...config,
  module: {
    ...config.module,
    rules: [
      ...(config.module?.rules ?? []),
      { test: /[\\/]reels\.md$/, type: "asset/source" },
    ],
  },
}));
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setConcurrency(3);
Config.setCodec("h264");
