import { ProviderRequestError } from "../errors";
import { parseDownloadItems, parseHiddenFields } from "../parser";
import { assertHttpUrl } from "../url";
import type { DownloaderAdapter, ProviderName, ResolveOptions, ResolveResult } from "./types";

type FormFieldBuilder = (inputUrl: string, hiddenFields: Record<string, string>) => URLSearchParams;

export type HtmlFormAdapterConfig = {
  name: ProviderName;
  baseUrl: string;
  locale: string;
  path?: string;
  refererPath?: string;
  allowedHosts: RegExp;
  buildFields?: FormFieldBuilder;
};

const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export abstract class BaseHtmlFormAdapter implements DownloaderAdapter {
  readonly name: ProviderName;
  protected readonly endpointUrl: string;
  protected readonly refererUrl: string;

  constructor(private readonly adapterConfig: HtmlFormAdapterConfig) {
    this.name = adapterConfig.name;
    this.endpointUrl = buildUrl(adapterConfig.baseUrl, adapterConfig.path ?? `/${adapterConfig.locale}`);
    this.refererUrl = buildUrl(adapterConfig.baseUrl, adapterConfig.refererPath ?? adapterConfig.path ?? `/${adapterConfig.locale}`);
  }

  canHandle(url: string): boolean {
    try {
      return this.adapterConfig.allowedHosts.test(new URL(url).hostname.toLowerCase());
    } catch {
      return false;
    }
  }

  async resolve(url: string, options?: ResolveOptions): Promise<ResolveResult> {
    assertHttpUrl(url);

    if (!this.canHandle(url)) {
      throw new ProviderRequestError(`El adapter ${this.name} no soporta esta URL.`, 400);
    }

    const hiddenFields = await this.fetchHiddenFields(options);
    const body = this.buildRequestFields(url, hiddenFields);
    const html = await this.postForm(body, options);
    const items = parseDownloadItems(html);

    if (items.length === 0) {
      throw new ProviderRequestError(
        `No se encontraron enlaces descargables en la respuesta de ${this.name}. Puede que el sitio haya cambiado o que la URL no tenga video público.`
      );
    }

    return {
      provider: this.name,
      sourceUrl: url,
      items,
      meta: {
        endpoint: this.endpointUrl,
        hiddenFields: Object.keys(hiddenFields).sort()
      }
    };
  }

  protected buildRequestFields(inputUrl: string, hiddenFields: Record<string, string>): URLSearchParams {
    if (this.adapterConfig.buildFields) {
      return this.adapterConfig.buildFields(inputUrl, hiddenFields);
    }

    const fields = new URLSearchParams();

    for (const [key, value] of Object.entries(hiddenFields)) {
      if (value && !["id", "url"].includes(key)) fields.set(key, value);
    }

    fields.set("id", inputUrl);
    fields.set("locale", this.adapterConfig.locale);
    fields.set("source", "form");

    return fields;
  }

  private async fetchHiddenFields(options?: ResolveOptions): Promise<Record<string, string>> {
    const response = await fetch(this.refererUrl, {
      method: "GET",
      signal: options?.signal,
      headers: this.defaultHeaders()
    });

    if (!response.ok) {
      throw new ProviderRequestError(`GET ${this.refererUrl} falló con HTTP ${response.status}`);
    }

    return parseHiddenFields(await response.text());
  }

  private async postForm(body: URLSearchParams, options?: ResolveOptions): Promise<string> {
    const response = await fetch(this.endpointUrl, {
      method: "POST",
      signal: options?.signal,
      body,
      headers: {
        ...this.defaultHeaders(),
        "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
        "hx-current-url": this.refererUrl,
        "hx-request": "true",
        "origin": new URL(this.endpointUrl).origin,
        "referer": this.refererUrl
      }
    });

    const html = await response.text();

    if (!response.ok) {
      throw new ProviderRequestError(`POST ${this.endpointUrl} falló con HTTP ${response.status}: ${html.slice(0, 200)}`);
    }

    return html;
  }

  private defaultHeaders(): HeadersInit {
    return {
      "accept": "text/html, */*; q=0.01",
      "accept-language": "es-ES,es;q=0.9,en;q=0.8",
      "user-agent": DEFAULT_USER_AGENT
    };
  }
}

function buildUrl(baseUrl: string, path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${baseUrl.replace(/\/+$/, "")}${normalizedPath}`;
}
