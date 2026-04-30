import type { ProviderName } from "./adapters/types";

export function detectProvider(inputUrl: string): ProviderName | null {
  let host: string;

  try {
    host = new URL(inputUrl).hostname.toLowerCase();
  } catch {
    return null;
  }

  if (host === "x.com" || host.endsWith(".x.com") || host === "twitter.com" || host.endsWith(".twitter.com")) {
    return "twitter";
  }

  if (host === "instagram.com" || host.endsWith(".instagram.com") || host === "instagr.am" || host.endsWith(".instagr.am")) {
    return "instagram";
  }

  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
    return "tiktok";
  }

  if (
    host === "facebook.com" ||
    host.endsWith(".facebook.com") ||
    host === "fb.com" ||
    host.endsWith(".fb.com") ||
    host === "fb.watch"
  ) {
    return "facebook";
  }

  return null;
}

export function assertHttpUrl(inputUrl: string): void {
  let parsed: URL;

  try {
    parsed = new URL(inputUrl);
  } catch {
    throw new Error("URL inválida.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("La URL debe usar http o https.");
  }
}
