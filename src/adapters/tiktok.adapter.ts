import { config } from "../config";
import { ProviderRequestError } from "../errors";
import { parseDownloadItems, parseHiddenFields, parseIncludeVals } from "../parser";
import { assertHttpUrl } from "../url";
import type { DownloaderAdapter, ResolveOptions, ResolveResult } from "./types";

const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export class TikTokAdapter implements DownloaderAdapter {
  readonly name = "tiktok" as const;

  canHandle(url: string): boolean {
    try {
      const host = new URL(url).hostname.toLowerCase();
      return host === "tiktok.com" || host.endsWith(".tiktok.com");
    } catch {
      return false;
    }
  }

  async resolve(url: string, options?: ResolveOptions): Promise<ResolveResult> {
    assertHttpUrl(url);

    if (!this.canHandle(url)) {
      throw new ProviderRequestError("El adapter tiktok no soporta esta URL.", 400);
    }

    const bootstrapUrl = config.tiktok.baseUrl;
    const endpointUrl = `${config.tiktok.baseUrl}/abc?url=dl`;
    const bootstrapHtml = await this.getHtml(bootstrapUrl, options);
    const hiddenFields = parseHiddenFields(bootstrapHtml);
    const includeVals = parseIncludeVals(bootstrapHtml);
    const scriptVars = {
      tt: extractScriptStringVar(bootstrapHtml, "s_tt")
    };
    const body = this.buildBody(url, hiddenFields, includeVals, scriptVars);
    const resultHtml = await this.postForm(endpointUrl, bootstrapUrl, body, options);
    const resultHiddenFields = parseHiddenFields(resultHtml);
    const items = parseDownloadItems(resultHtml)
      .filter((item) => !/\bmp3\b/i.test(item.label ?? ""))
      .map((item) => ({
        ...item,
        url: absoluteUrl(item.url, config.tiktok.baseUrl)
      }));

    if (items.length === 0) {
      throw new ProviderRequestError(
        "No se encontraron enlaces descargables en la respuesta de tiktok. Puede que el sitio haya cambiado o que la URL no tenga video público."
      );
    }

    return {
      provider: this.name,
      sourceUrl: url,
      items,
      meta: {
        endpoint: endpointUrl,
        bootstrap: bootstrapUrl,
        hiddenFields: Object.keys(hiddenFields).sort(),
        includeVals: Object.keys(includeVals).sort(),
        scriptVars: Object.entries(scriptVars)
          .filter(([, value]) => Boolean(value))
          .map(([key]) => key)
          .sort(),
        resultHiddenFields: Object.keys(resultHiddenFields).sort()
      }
    };
  }

  private buildBody(
    inputUrl: string,
    hiddenFields: Record<string, string>,
    includeVals: Record<string, string>,
    scriptVars: Record<string, string | null>
  ): URLSearchParams {
    const fields = new URLSearchParams();

    fields.set("id", inputUrl);
    fields.set("locale", config.tiktok.locale);

    const tt = hiddenFields.tt || includeVals.tt || scriptVars.tt;
    if (tt) fields.set("tt", tt);

    const debug = hiddenFields.debug || includeVals.debug;
    if (debug) fields.set("debug", debug);

    return fields;
  }

  private async getHtml(url: string, options?: ResolveOptions): Promise<string> {
    const response = await fetch(url, {
      method: "GET",
      signal: options?.signal,
      headers: this.defaultHeaders()
    });

    const html = await response.text();

    if (!response.ok) {
      throw new ProviderRequestError(`GET ${url} falló con HTTP ${response.status}: ${html.slice(0, 200)}`);
    }

    return html;
  }

  private async postForm(
    endpointUrl: string,
    refererUrl: string,
    body: URLSearchParams,
    options?: ResolveOptions
  ): Promise<string> {
    const response = await fetch(endpointUrl, {
      method: "POST",
      signal: options?.signal,
      body,
      headers: {
        ...this.defaultHeaders(),
        "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
        "hx-current-url": refererUrl,
        "hx-request": "true",
        "origin": new URL(endpointUrl).origin,
        "referer": refererUrl
      }
    });

    const html = await response.text();

    if (!response.ok) {
      throw new ProviderRequestError(`POST ${endpointUrl} falló con HTTP ${response.status}: ${html.slice(0, 200)}`);
    }

    return html;
  }

  private defaultHeaders(): HeadersInit {
    return {
      "accept": "text/html, */*; q=0.01",
      "accept-language": "en-US,en;q=0.9,es;q=0.8",
      "user-agent": USER_AGENT
    };
  }
}

function absoluteUrl(url: string, baseUrl: string): string {
  return new URL(url, baseUrl).toString();
}

function extractScriptStringVar(html: string, name: string): string | null {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = html.match(new RegExp(`\\b${escapedName}\\s*=\\s*['"]([^'"]+)['"]`));
  return match?.[1] ?? null;
}
