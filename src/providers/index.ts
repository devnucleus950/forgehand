import type { Provider } from "../types.js";
import { createAnthropicProvider } from "./anthropic.js";
import { createGroqProvider } from "./groq.js";

const PROVIDERS = {
  anthropic: { keyName: "ANTHROPIC_API_KEY", create: createAnthropicProvider },
  groq: { keyName: "GROQ_API_KEY", create: createGroqProvider },
} as const;

export const PROVIDER_NAMES = Object.keys(PROVIDERS);

// env is a parameter so tests can pass a fake one instead of touching process.env.
export function getProvider(name: string, env: Record<string, string | undefined> = process.env): Provider {
  if (!Object.hasOwn(PROVIDERS, name)) {
    throw new Error(`Unknown provider "${name}". Valid providers: ${PROVIDER_NAMES.join(", ")}`);
  }
  const { keyName, create } = PROVIDERS[name as keyof typeof PROVIDERS];
  const key = env[keyName];
  if (!key) throw new Error(`Missing ${keyName} — copy .env.example to .env`);
  return create(key);
}
