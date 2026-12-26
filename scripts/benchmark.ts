import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { atomicJson } from "../providers/higgsfield/ledger";
import { capture } from "./processes";
import { describeFile } from "./runs";

import { hyperframesPaths } from "./native";
const { cli, browser } = hyperframesPaths();
if (!existsSync(cli) || !browser || !existsSync(browser))
  throw new Error(
    "Indica VF_HYPERFRAMES_BIN y HYPERFRAMES_BROWSER_PATH locales.",
  );
process.env.HYPERFRAMES_BROWSER_PATH = browser;
process.env.HYPERFRAMES_NO_TELEMETRY = "1";
process.env.HYPERFRAMES_NO_UPDATE_CHECK = "1";
const parent = resolve("output", "benchmarks");
mkdirSync(parent, { recursive: true });
const folder = mkdtempSync(join(parent, "pair-"));
const html = join(folder, "hf");
mkdirSync(html);
const image =
  "data:image/webp;base64," +
  readFileSync("public/productions/nemi-tu-tiempo/agenda.webp").toString(
    "base64",
  );
const entry = join(folder, "index.tsx");
writeFileSync(
  entry,
  `import React from 'react';
import {registerRoot,Composition,useCurrentFrame,Img} from 'remotion';
const Panel=()=> <div style={{width:640,height:360,background:'#10372d'}}><Img src="${image}" style={{width:450,height:300,position:'absolute',top:30,left:45+useCurrentFrame()*1.5}}/></div>;
registerRoot(()=> <Composition id="Panel" component={Panel} durationInFrames={60} width={640} height={360} fps={30}/>);`,
);
writeFileSync(
  join(html, "index.html"),
  `<!doctype html><html><head><style>body{margin:0}main{width:640px;height:360px;background:#10372d}img{width:450px;height:300px;position:absolute;top:30px;left:45px}</style></head><body>
<main id="panel" data-composition-id="panel" data-start="0" data-duration="2" data-width="640" data-height="360">
<img id="ui" src="${image}"></main>
<script>let at=0; const timeline={duration:()=>2,totalDuration:()=>2,paused:()=>true,pause(){return this},getChildren:()=>[],seek(t){at=t;document.getElementById('ui').style.left=(45+45*t)+'px';return this},time(t){return t==null?at:this.seek(t)},totalTime(t){return this.time(t)},progress(t){return t==null?at/2:this.seek(2*t)}};window.__timelines={panel:timeline}</script></body></html>`,
);
function bench(name: string, command: string, args: string[]) {
  const start = performance.now();
  try {
    capture(command, args);
  } catch (e) {
    writeFileSync(join(folder, name + ".log"), String(e));
    throw e;
  }
  const ms = Math.round(performance.now() - start);
  const file = join(folder, name + ".mp4");
  const check = JSON.parse(
    capture("ffprobe", [
      "-v",
      "error",
      "-count_frames",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height,nb_read_frames,duration,avg_frame_rate",
      "-of",
      "json",
      file,
    ]).stdout,
  ).streams[0];
  if (
    check.nb_read_frames !== "60" ||
    check.width !== 640 ||
    check.height !== 360 ||
    check.avg_frame_rate !== "30/1"
  )
    throw new Error("Salida no comparable " + name);
  return { name, ms, ...describeFile(file), ...check };
}
console.log(folder);
const a = bench("remotion", process.execPath, [
  resolve("node_modules/@remotion/cli/remotion-cli.js"),
  "render",
  entry,
  "Panel",
  join(folder, "remotion.mp4"),
  "--concurrency=1",
  "--log=warn",
]);
const b = bench("hyperframes", cli, [
  "render",
  html,
  "--workers",
  "1",
  "--fps",
  "30",
  "--output",
  join(folder, "hyperframes.mp4"),
]);
const quality = capture("ffmpeg", [
  "-hide_banner",
  "-i",
  a.path,
  "-i",
  b.path,
  "-lavfi",
  "[0:v][1:v]ssim",
  "-an",
  "-f",
  "null",
  "-",
]).stderr.match(/All:([\d.]+)/)?.[1];
const result = { samples: [a, b], ssim: quality, credits: 0 };
atomicJson(join(folder, "comparison.json"), result);
console.log(JSON.stringify(result));
