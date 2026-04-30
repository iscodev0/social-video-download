import { config } from "../config";
import { ProviderRequestError } from "../errors";
import { parseAttributes, stripTags } from "../parser";
import { assertHttpUrl } from "../url";
import type { DownloaderAdapter, DownloadItem, ResolveOptions, ResolveResult } from "./types";

const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export class FacebookAdapter implements DownloaderAdapter {
  readonly name = "facebook" as const;

  canHandle(url: string): boolean {
    try {
      const host = new URL(url).hostname.toLowerCase();
      return (
        host === "facebook.com" ||
        host.endsWith(".facebook.com") ||
        host === "fb.com" ||
        host.endsWith(".fb.com") ||
        host === "fb.watch"
      );
    } catch {
      return false;
    }
  }

  async resolve(url: string, options?: ResolveOptions): Promise<ResolveResult> {
    assertHttpUrl(url);

    if (!this.canHandle(url)) {
      throw new ProviderRequestError("El adapter facebook no soporta esta URL.", 400);
    }

    const endpointUrl = `${config.facebook.baseUrl}/process`;
    const refererUrl = `${config.facebook.baseUrl}/${config.facebook.locale}`;
    const body = new URLSearchParams({
      id: url,
      locale: config.facebook.locale
    });

    const html = await this.postForm(endpointUrl, refererUrl, body, options);
    const items = parseFacebookItems(html);

    if (items.length === 0) {
      throw new ProviderRequestError(
        "No se encontraron enlaces descargables en la respuesta de facebook. Puede que el sitio haya cambiado o que la URL no tenga video público."
      );
    }

    return {
      provider: this.name,
      sourceUrl: url,
      items,
      meta: {
        endpoint: endpointUrl,
        locale: config.facebook.locale
      }
    };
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
        "accept": "text/html, */*; q=0.01",
        "accept-language": "es-ES,es;q=0.9,en;q=0.8",
        "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
        "hx-current-url": refererUrl,
        "hx-request": "true",
        "origin": new URL(endpointUrl).origin,
        "referer": refererUrl,
        "user-agent": USER_AGENT
      }
    });

    const html = await response.text();

    if (!response.ok) {
      throw new ProviderRequestError(`POST ${endpointUrl} falló con HTTP ${response.status}: ${html.slice(0, 200)}`);
    }

    return html;
  }
}

function parseFacebookItems(html: string): DownloadItem[] {
  const items: DownloadItem[] = [];
  const seenUrls = new Set<string>();
  const listItemRegex = /<li\b[^>]*class=(?:"[^"]*\bresults-list-item\b[^"]*"|'[^']*\bresults-list-item\b[^']*')[^>]*>([\s\S]*?)<\/li>/gi;

  for (const listItemMatch of html.matchAll(listItemRegex)) {
    const listItemHtml = listItemMatch[1] ?? "";
    const anchorMatch = listItemHtml.match(/<a\b([^>]*)>([\s\S]*?)<\/a>/i);
    if (!anchorMatch) continue;

    const attrs = parseAttributes(`<a${anchorMatch[1] ?? ""}>`);
    const className = attrs.class ?? "";

    if (/\bmp3\b/i.test(className) || /\bmp3\b/i.test(stripTags(listItemHtml))) continue;
    if (!/\bhd-button\b|\bsd-button\b/.test(className)) continue;

    const href = attrs.href?.trim();
    if (!href || href === "#" || seenUrls.has(href)) continue;
    seenUrls.add(href);

    const quality = stripTags(listItemHtml.replace(anchorMatch[0], ""));
    const buttonLabel = stripTags(anchorMatch[2] ?? "");
    const downloadName = attrs.download;

    items.push({
      url: href,
      label: [quality, buttonLabel].filter(Boolean).join(" "),
      quality: quality || undefined,
      isBest: /\bhd-button\b/.test(className),
      source: "href",
      mimeType: downloadName?.toLowerCase().endsWith(".mp4") ? "video/mp4" : undefined
    });
  }

  return items;
}
