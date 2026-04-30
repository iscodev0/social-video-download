import { config } from "../config";
import { ProviderRequestError } from "../errors";
import { parseDownloadItems, parseHiddenFields, parseIncludeVals } from "../parser";
import { assertHttpUrl } from "../url";
import type { DownloaderAdapter, ResolveOptions, ResolveResult } from "./types";

const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export class InstagramAdapter implements DownloaderAdapter {
  readonly name = "instagram" as const;

  canHandle(url: string): boolean {
    try {
      const host = new URL(url).hostname.toLowerCase();
      return /(^|\.)instagram\.com$|(^|\.)instagr\.am$/i.test(host);
    } catch {
      return false;
    }
  }

  async resolve(url: string, options?: ResolveOptions): Promise<ResolveResult> {
    assertHttpUrl(url);

    if (!this.canHandle(url)) {
      throw new ProviderRequestError("El adapter instagram no soporta esta URL.", 400);
    }

    const shortcode = extractInstagramShortcode(url);
    if (!shortcode) {
      throw new ProviderRequestError("No se pudo detectar el shortcode de Instagram en la URL.", 400);
    }

    const homeUrl = buildUrl(config.instagram.baseUrl, `/${config.instagram.locale}`);
    const endpointUrl = buildUrl(config.instagram.baseUrl, `/reels/${shortcode}/`);
    const bootstrapHtml = await this.getHtml(homeUrl, options);
    const hiddenFields = parseHiddenFields(bootstrapHtml);
    const includeVals = parseIncludeVals(bootstrapHtml);
    const body = this.buildBody(url, hiddenFields, includeVals);
    const resultHtml = await this.postForm(endpointUrl, homeUrl, body, options);
    const items = parseDownloadItems(resultHtml).filter((item) => !/\bmp3\b/i.test(item.label ?? ""));

    if (items.length === 0) {
      throw new ProviderRequestError(
        "No se encontraron enlaces descargables en la respuesta de instagram. Puede que el sitio haya cambiado, requiera Turnstile o que la URL no tenga contenido público."
      );
    }

    return {
      provider: this.name,
      sourceUrl: url,
      items,
      meta: {
        endpoint: endpointUrl,
        bootstrap: homeUrl,
        shortcode,
        hiddenFields: Object.keys(hiddenFields).sort(),
        includeVals: Object.keys(includeVals).sort()
      }
    };
  }

  private buildBody(
    inputUrl: string,
    hiddenFields: Record<string, string>,
    includeVals: Record<string, string>
  ): URLSearchParams {
    const fields = new URLSearchParams();

    fields.set("id", inputUrl);
    fields.set("locale", hiddenFields.locale || config.instagram.locale);
    fields.set("cf-turnstile-response", hiddenFields["cf-turnstile-response"] ?? "");

    if (includeVals.tt) fields.set("tt", includeVals.tt);
    if (includeVals.ts) fields.set("ts", includeVals.ts);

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
      "accept-language": "es-ES,es;q=0.9,en;q=0.8",
      "user-agent": USER_AGENT
    };
  }
}

function extractInstagramShortcode(inputUrl: string): string | null {
  const parsed = new URL(inputUrl);
  const [, section, shortcode] = parsed.pathname.split("/");

  if (!section || !shortcode) return null;
  if (!["reel", "reels", "p", "tv"].includes(section.toLowerCase())) return null;

  return shortcode;
}

function buildUrl(baseUrl: string, path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${baseUrl.replace(/\/+$/, "")}${normalizedPath}`;
}
