import { adapters } from "./adapters/registry";
import type { ProviderName } from "./adapters/types";
import { config } from "./config";
import { AppError } from "./errors";

type ResolveBody = {
  provider?: ProviderName | "auto";
  url?: string;
};

const server = Bun.serve({
  port: config.port,
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, providers: adapters.list() });
    }

    if (request.method === "POST" && url.pathname === "/resolve") {
      return handleResolve(request);
    }

    return json({ error: "NOT_FOUND", message: "Ruta no encontrada." }, 404);
  }
});

console.log(`Servidor local listo en http://localhost:${server.port}`);
console.log(`POST http://localhost:${server.port}/resolve`);

async function handleResolve(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as ResolveBody;

    if (!body.url) {
      return json({ error: "BAD_REQUEST", message: "Falta body.url." }, 400);
    }

    const provider = !body.provider || body.provider === "auto" ? undefined : body.provider;
    const result = await adapters.resolve(body.url, provider, { signal: request.signal });

    return json(result);
  } catch (error) {
    if (error instanceof AppError) {
      return json({ error: error.code, message: error.message }, error.status);
    }

    return json({ error: "INTERNAL_ERROR", message: error instanceof Error ? error.message : "Error desconocido." }, 500);
  }
}

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      "access-control-allow-origin": "http://localhost",
      "cache-control": "no-store"
    }
  });
}
