import { UnsupportedProviderError } from "../errors";
import { detectProvider } from "../url";
import { FacebookAdapter } from "./facebook.adapter";
import { InstagramAdapter } from "./instagram.adapter";
import { TikTokAdapter } from "./tiktok.adapter";
import { TwitterAdapter } from "./twitter.adapter";
import type { DownloaderAdapter, ProviderName, ResolveOptions, ResolveResult } from "./types";

export class AdapterRegistry {
  private readonly adapters = new Map<ProviderName, DownloaderAdapter>();

  constructor(adapters: DownloaderAdapter[]) {
    for (const adapter of adapters) {
      this.adapters.set(adapter.name, adapter);
    }
  }

  list(): ProviderName[] {
    return [...this.adapters.keys()];
  }

  get(provider: ProviderName): DownloaderAdapter {
    const adapter = this.adapters.get(provider);
    if (!adapter) throw new UnsupportedProviderError(provider);
    return adapter;
  }

  async resolve(inputUrl: string, provider?: ProviderName, options?: ResolveOptions): Promise<ResolveResult> {
    const selectedProvider = provider ?? detectProvider(inputUrl);
    if (!selectedProvider) throw new UnsupportedProviderError(provider ?? "auto");

    const adapter = this.get(selectedProvider);

    return adapter.resolve(inputUrl, options);
  }
}

export const adapters = new AdapterRegistry([
  new TwitterAdapter(),
  new InstagramAdapter(),
  new TikTokAdapter(),
  new FacebookAdapter()
]);
