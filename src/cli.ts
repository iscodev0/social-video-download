import { adapters } from "./adapters/registry";
import type { ProviderName } from "./adapters/types";
import { AppError } from "./errors";

const [, , providerArg, urlArg] = Bun.argv;

function printUsage(): never {
  console.error(`Uso:
  bun run cli <provider|auto> <url>

Providers:
  ${adapters.list().join(", ")}, auto

Ejemplo:
  bun run cli twitter "https://x.com/i/status/2049585589306224958"`);
  process.exit(1);
}

if (!providerArg || !urlArg) {
  printUsage();
}

const provider = providerArg === "auto" ? undefined : (providerArg as ProviderName);

try {
  const result = await adapters.resolve(urlArg, provider);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  if (error instanceof AppError) {
    console.error(JSON.stringify({ error: error.code, message: error.message }, null, 2));
    process.exit(error.status >= 500 ? 2 : 1);
  }

  console.error(error);
  process.exit(2);
}
