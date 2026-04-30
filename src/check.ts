import { parseDownloadItems, parseHiddenFields, parseIncludeVals } from "./parser";

const sampleHtml = `
<input type="hidden" name="tt" value="token">
<form data-include-vals="tt:'include-token', ts:1776370123"></form>
<a data-directurl="https://cdn.example/hd.mp4" class="download_link download-btn quality-best">
  <span>Download HD 1920x1080</span>
</a>
<a href="https://cdn.example/sd.mp4" data-directurl="" class="download_link download-btn">
  <span>Download 640x360</span>
</a>
<a href="https://cdn.example/tiktok.mp4" class="pure-button download_link without_watermark">
  Without watermark
</a>`;

const fields = parseHiddenFields(sampleHtml);
const includeVals = parseIncludeVals(sampleHtml);
const items = parseDownloadItems(sampleHtml);

if (fields.tt !== "token") {
  throw new Error("parseHiddenFields falló.");
}

if (includeVals.tt !== "include-token" || includeVals.ts !== "1776370123") {
  throw new Error("parseIncludeVals falló.");
}

if (items.length !== 3 || items[0]?.url !== "https://cdn.example/hd.mp4" || !items[0]?.isBest) {
  throw new Error("parseDownloadItems falló con data-directurl.");
}

if (items[1]?.url !== "https://cdn.example/sd.mp4") {
  throw new Error("parseDownloadItems falló con href.");
}

const facebookHtml = `
<li class="results-list-item">
  720p(HD)
  <a href="https://cdn.example/fb-hd.mp4" download="video-hd.mp4" class="bxmfunk-button ripple-btn hd-button">
    Descargar
  </a>
</li>`;

if (!facebookHtml.includes("hd-button")) {
  throw new Error("fixture de Facebook inválido.");
}

console.log("check ok");
