export type AppConfig = {
  port: number;
  twitter: {
    baseUrl: string;
    locale: string;
  };
  instagram: {
    baseUrl: string;
    locale: string;
  };
  tiktok: {
    baseUrl: string;
    locale: string;
  };
  facebook: {
    baseUrl: string;
    locale: string;
  };
};

function envNumber(name: string, fallback: number): number {
  const value = Bun.env[name];
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function withoutTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

export const config: AppConfig = {
  port: envNumber("PORT", 3000),
  twitter: {
    baseUrl: withoutTrailingSlash(Bun.env.SSS_TWITTER_BASE_URL ?? "https://ssstwitter.com"),
    locale: Bun.env.SSS_TWITTER_LOCALE ?? "es"
  },
  instagram: {
    baseUrl: withoutTrailingSlash(Bun.env.INSTAGRAM_BASE_URL ?? "https://reelsvideo.io"),
    locale: Bun.env.INSTAGRAM_LOCALE ?? "es"
  },
  tiktok: {
    baseUrl: withoutTrailingSlash(Bun.env.TIKTOK_BASE_URL ?? "https://ssstik.io"),
    locale: Bun.env.TIKTOK_LOCALE ?? "en"
  },
  facebook: {
    baseUrl: withoutTrailingSlash(Bun.env.FACEBOOK_BASE_URL ?? "https://getmyfb.com"),
    locale: Bun.env.FACEBOOK_LOCALE ?? "es"
  }
};
