export type ProviderName = "twitter" | "instagram" | "tiktok" | "facebook";

export type ResolveOptions = {
  signal?: AbortSignal;
};

export type DownloadItem = {
  url: string;
  label?: string;
  quality?: string;
  isBest?: boolean;
  source?: "href" | "data-directurl" | "json" | "unknown";
  mimeType?: string;
  sizeBytes?: number;
};

export type ResolveResult = {
  provider: ProviderName;
  sourceUrl: string;
  items: DownloadItem[];
  meta?: Record<string, unknown>;
};

export interface DownloaderAdapter {
  readonly name: ProviderName;
  canHandle(url: string): boolean;
  resolve(url: string, options?: ResolveOptions): Promise<ResolveResult>;
}
