import { DemoProvider } from "./demo";
import { FalProvider } from "./fal";
import { HiggsfieldProvider } from "./higgsfield";
import { ReplicateProvider } from "./replicate";
import { ProviderError, type Provider } from "./types";

export const PROVIDERS = ["higgsfield", "fal", "replicate", "demo"] as const;
export type ProviderName = (typeof PROVIDERS)[number];

/** Turkish names for people (UI and CLI). */
export const PROVIDER_LABELS: Record<ProviderName, string> = {
  higgsfield: "Higgsfield",
  fal: "fal",
  replicate: "Replicate",
  demo: "Demo",
};

/** What each provider's estimates count in. */
export const PROVIDER_UNITS: Record<ProviderName, { label: string; approximate?: boolean }> = {
  higgsfield: { label: "kredi" },
  fal: { label: "USD", approximate: true },
  replicate: { label: "USD", approximate: true },
  demo: { label: "kredi" },
};

/** The provider name from a flag or BRAND_PROVIDER; Higgsfield when neither is set. */
export function providerName(name?: string, env: Record<string, string | undefined> = process.env): ProviderName {
  const n = (name ?? env.BRAND_PROVIDER ?? "higgsfield").trim().toLowerCase();
  if (!(PROVIDERS as readonly string[]).includes(n)) throw new ProviderError(`Bilinmeyen sağlayıcı: ${n} (seçenekler: ${PROVIDERS.join(", ")})`);
  return n as ProviderName;
}

export function createProvider(name: ProviderName, env: Record<string, string | undefined> = process.env): Provider {
  switch (name) {
    case "fal":
      return new FalProvider({ env });
    case "replicate":
      return new ReplicateProvider({ env });
    case "demo":
      return new DemoProvider();
    default:
      return new HiggsfieldProvider();
  }
}
