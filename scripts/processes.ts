import { spawnSync } from "node:child_process";

export function capture(command: string, args: string[]) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    windowsHide: true,
  });
  if (result.error)
    throw new Error(
      `No se pudo iniciar ${command}. Verifica que esté en PATH.`,
      { cause: result.error },
    );
  if (result.status !== 0)
    throw new Error(
      `${command} terminó con código ${result.status ?? result.signal}:\n${result.stderr.slice(-6000)}`,
    );
  return { stdout: result.stdout, stderr: result.stderr };
}

export function run(command: string, args: string[]) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    windowsHide: true,
  });
  if (result.error)
    throw new Error(`No se pudo iniciar ${command}.`, { cause: result.error });
  if (result.status !== 0)
    throw new Error(
      `${command} terminó con código ${result.status ?? result.signal}.`,
    );
}
