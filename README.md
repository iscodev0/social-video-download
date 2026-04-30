# network-download

Proyecto Bun local para obtener enlaces de descarga desde páginas tipo downloader usando una estructura de adapters.

## Plataformas

- `twitter` / `x`: implementado con `https://ssstwitter.com/es`.
- `instagram`: implementado con `https://reelsvideo.io`.
- `tiktok`: implementado con `https://ssstik.io`.
- `facebook`: implementado con `https://getmyfb.com`.

> Nota: el proyecto no intenta saltar protecciones, tokens ni restricciones de los sitios. Si el proveedor limita solicitudes, se devuelve el error/respuesta del proveedor.

## Instalación

```bash
bun install
cp .env.example .env
```

## Uso por CLI

```bash
bun run cli twitter "https://x.com/i/status/2049585589306224958"
bun run cli instagram "https://www.instagram.com/reels/DXu3n4LiF3C/"
bun run cli tiktok "https://www.tiktok.com/@ruizkarol_/video/7630996349290384661"
bun run cli facebook "https://www.facebook.com/reel/1263599595957562"
```

Salida esperada:

```json
{
  "provider": "twitter",
  "sourceUrl": "...",
  "items": [
    {
      "url": "https://ssscdn.io/...",
      "quality": "HD 3496x2160",
      "isBest": true
    }
  ]
}
```

## Uso como API local

```bash
bun run start
```

Endpoints:

- `GET /health`
- `POST /resolve`

Ejemplo:

```bash
curl -X POST http://localhost:3000/resolve \
  -H 'content-type: application/json' \
  -d '{"provider":"twitter","url":"https://x.com/i/status/2049585589306224958"}'
```

## Estructura

```txt
src/
  adapters/
    base-html-form.adapter.ts
    facebook.adapter.ts
    instagram.adapter.ts
    registry.ts
    tiktok.adapter.ts
    twitter.adapter.ts
    types.ts
  cli.ts
  config.ts
  errors.ts
  index.ts
  parser.ts
  url.ts
```

## Cómo funciona el adapter de Twitter

1. Hace `GET https://ssstwitter.com/es` para intentar extraer campos ocultos (`tt`, `ts`, etc.).
2. Hace `POST https://ssstwitter.com/es` con:
   - `id=<url del tweet>`
   - `locale=es`
   - `tt=<token encontrado si existe>`
   - `ts=<timestamp encontrado si existe>`
   - `source=form`
3. Parsea el HTML de respuesta buscando enlaces `download_link` / `download-btn`, `href` y `data-directurl`.

Si el sitio cambia el HTML, normalmente solo hay que ajustar `src/parser.ts` o la configuración del adapter.

## Cómo funciona el adapter de Instagram

1. Detecta el shortcode de la URL de Instagram (`/reel/`, `/reels/`, `/p/` o `/tv/`).
2. Hace `GET https://reelsvideo.io/es` para extraer:
   - `locale`
   - `cf-turnstile-response`
   - `tt`
   - `ts`
3. Hace `POST https://reelsvideo.io/reels/<shortcode>/` con:
   - `id=<url de Instagram>`
   - `locale=es`
   - `cf-turnstile-response=`
   - `tt=<token encontrado si existe>`
   - `ts=<timestamp encontrado si existe>`
4. Parsea el HTML buscando enlaces `download_link`, como el botón `Descargar video`.

## Cómo funciona el adapter de TikTok

1. Hace `GET https://ssstik.io` para extraer tokens del formulario (`tt` desde hidden input, `data-include-vals` o variable JS `s_tt`).
2. Hace `POST https://ssstik.io/abc?url=dl` con:
   - `id=<url de TikTok>`
   - `locale=en`
   - `tt=<token encontrado si existe>`
3. Parsea el HTML buscando enlaces `download_link`.
4. Devuelve enlaces de video y filtra el botón MP3.

## Cómo funciona el adapter de Facebook

1. Hace `POST https://getmyfb.com/process` con:
   - `id=<url de Facebook>`
   - `locale=es`
2. Parsea la lista `results-list` buscando botones `hd-button` / `sd-button`.
3. Devuelve enlaces de video y filtra el botón MP3.
# social-video-download
