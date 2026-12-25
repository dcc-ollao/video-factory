import { createHash } from "node:crypto";

const scale = 1_000_000;

export function creditUnits(value: string | number) {
  const match = /^(\d+)(?:\.(\d{1,6}))?$/.exec(String(value));
  if (!match)
    throw new Error(
      "Se requieren créditos no negativos con hasta seis decimales.",
    );
  const units =
    BigInt(match[1]!) * BigInt(scale) + BigInt((match[2] ?? "").padEnd(6, "0"));
  if (units > BigInt(Number.MAX_SAFE_INTEGER))
    throw new Error("Cantidad de créditos fuera del rango admitido.");
  return Number(units);
}

export function balanceUnits(value: number) {
  // El workspace devuelve float32 con ruido decimal. Se redondea hacia abajo.
  const units = Math.floor(value * scale);
  if (!Number.isSafeInteger(units))
    throw new Error("Saldo Higgsfield fuera del rango admitido.");
  return Math.max(0, units);
}

export function addUnits(values: number[]) {
  const sum = values.reduce((total, value) => total + value, 0);
  if (!Number.isSafeInteger(sum))
    throw new Error("Total de créditos fuera del rango admitido.");
  return sum;
}

export function credits(units: number) {
  const decimal = String(units % scale)
    .padStart(6, "0")
    .replace(/0+$/, "");
  const integer = String(BigInt(units) / BigInt(scale));
  return decimal ? `${integer}.${decimal}` : integer;
}

export function digest(value: unknown) {
  function sorted(item: unknown): unknown {
    if (Array.isArray(item)) return item.map(sorted);
    if (item && typeof item === "object") {
      return Object.fromEntries(
        Object.entries(item)
          .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
          .map(([key, value]) => [key, sorted(value)]),
      );
    }
    return item;
  }
  return createHash("sha256")
    .update(JSON.stringify(sorted(value)))
    .digest("hex");
}
