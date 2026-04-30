import type { DownloadItem } from "./adapters/types";

export type HiddenFields = Record<string, string>;

const ENTITY_MAP: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: "\"",
  apos: "'",
  "#39": "'"
};

export function decodeHtmlEntities(value: string): string {
  return value.replace(/&([^;]+);/g, (match, entity) => {
    if (ENTITY_MAP[entity]) return ENTITY_MAP[entity];

    if (entity.startsWith("#x")) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }

    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }

    return match;
  });
}

export function stripTags(value: string): string {
  return decodeHtmlEntities(value.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export function parseAttributes(tag: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const attrRegex = /([:\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

  for (const match of tag.matchAll(attrRegex)) {
    const [, name, doubleQuoted, singleQuoted, bare] = match;
    if (!name || name === "a" || name === "input") continue;
    attributes[name.toLowerCase()] = decodeHtmlEntities(doubleQuoted ?? singleQuoted ?? bare ?? "");
  }

  return attributes;
}

export function parseHiddenFields(html: string): HiddenFields {
  const fields: HiddenFields = {};
  const inputRegex = /<input\b[^>]*>/gi;

  for (const match of html.matchAll(inputRegex)) {
    const attrs = parseAttributes(match[0]);
    const name = attrs.name;
    if (!name) continue;
    fields[name] = attrs.value ?? "";
  }

  return fields;
}

export function parseIncludeVals(html: string): Record<string, string> {
  const values: Record<string, string> = {};
  const attrRegex = /data-include-vals\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;

  for (const match of html.matchAll(attrRegex)) {
    const rawValue = decodeHtmlEntities(match[1] ?? match[2] ?? "");

    for (const pair of rawValue.matchAll(/([\w-]+)\s*:\s*(?:'([^']*)'|"([^"]*)"|([^,\s]+))/g)) {
      const [, key, singleQuoted, doubleQuoted, bare] = pair;
      if (!key) continue;
      values[key] = singleQuoted ?? doubleQuoted ?? bare ?? "";
    }
  }

  return values;
}

export function parseDownloadItems(html: string): DownloadItem[] {
  const items: DownloadItem[] = [];
  const seenUrls = new Set<string>();
  const anchorRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;

  for (const match of html.matchAll(anchorRegex)) {
    const fullTag = `<a${match[1] ?? ""}>`;
    const attrs = parseAttributes(fullTag);
    const className = attrs.class ?? "";
    const isDownloadLink = /\bdownload_link\b/.test(className) || /\bdownload-btn\b/.test(className);

    if (!isDownloadLink) continue;

    const directUrl = attrs["data-directurl"]?.trim();
    const href = attrs.href?.trim();
    const url = directUrl || href;

    if (!url || url === "#" || seenUrls.has(url)) continue;
    seenUrls.add(url);

    const label = stripTags(match[2] ?? "");
    const quality = label
      .replace(/^download\s*/i, "")
      .replace(/^descargar\s*/i, "")
      .trim();

    items.push({
      url,
      label: label || undefined,
      quality: quality || undefined,
      isBest: /\bquality-best\b/.test(className),
      source: directUrl ? "data-directurl" : "href"
    });
  }

  return items;
}
