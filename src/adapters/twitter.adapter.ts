import { config } from "../config";
import { BaseHtmlFormAdapter } from "./base-html-form.adapter";

export class TwitterAdapter extends BaseHtmlFormAdapter {
  constructor() {
    super({
      name: "twitter",
      baseUrl: config.twitter.baseUrl,
      locale: config.twitter.locale,
      path: `/${config.twitter.locale}`,
      allowedHosts: /(^|\.)((x|twitter)\.com)$/i,
      buildFields(inputUrl, hiddenFields) {
        const fields = new URLSearchParams();

        fields.set("id", inputUrl);
        fields.set("locale", config.twitter.locale);

        // Estos campos aparecen en el POST real compartido por el usuario.
        // Si la página los expone como inputs hidden, los reutilizamos.
        // Si no aparecen, no inventamos tokens ni intentamos saltar protecciones.
        if (hiddenFields.tt) fields.set("tt", hiddenFields.tt);
        if (hiddenFields.ts) fields.set("ts", hiddenFields.ts);

        fields.set("source", "form");
        return fields;
      }
    });
  }
}
