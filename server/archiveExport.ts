import { createRequire } from "node:module";
import { PassThrough } from "node:stream";
import { getLogoGenerationsByIds } from "./db";
import { storageGetSignedUrl, storagePut } from "./storage";

const require = createRequire(import.meta.url);
const archiver = require("archiver") as (format: "zip", options: { zlib: { level: number } }) => any;

type ExportLogo = Awaited<ReturnType<typeof getLogoGenerationsByIds>>[number];

function getStorageKey(url: string) {
  const prefix = "/manus-storage/";
  if (!url.startsWith(prefix)) throw new Error("Only stored LogoForge images can be exported.");
  return url.slice(prefix.length);
}

function makeFileName(logo: ExportLogo) {
  const brand = logo.brandName.trim().replace(/[^a-zA-Z0-9\u4e00-\u9fff]+/g, "-").replace(/^-|-$/g, "") || "logo";
  const variant = logo.variant.trim().replace(/[^a-zA-Z0-9\u4e00-\u9fff]+/g, "-").replace(/^-|-$/g, "") || "variant";
  return `${brand}-${variant}-${logo.id}.png`;
}

async function buildArchive(logos: ExportLogo[]) {
  const archive = archiver("zip", { zlib: { level: 9 } });
  const stream = new PassThrough();
  const chunks: Buffer[] = [];
  stream.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
  const completed = new Promise<Buffer>((resolve, reject) => {
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
    archive.on("error", reject);
  });
  archive.pipe(stream);

  for (const logo of logos) {
    const signedUrl = await storageGetSignedUrl(getStorageKey(logo.imageUrl));
    const imageResponse = await fetch(signedUrl);
    if (!imageResponse.ok) throw new Error(`Unable to retrieve Logo ${logo.id} for export.`);
    archive.append(Buffer.from(await imageResponse.arrayBuffer()), { name: makeFileName(logo) });
  }
  await archive.finalize();
  return completed;
}

export async function createLogoArchive(userId: number, logoIds: number[]) {
  const logos = await getLogoGenerationsByIds(userId, logoIds);
  if (logos.length !== logoIds.length) throw new Error("Some selected logos are unavailable or do not belong to you.");
  const archiveBuffer = await buildArchive(logos);
  const filename = `logoforge-${new Date().toISOString().slice(0, 10)}-${logos.length}-logos.zip`;
  const { url } = await storagePut(`exports/${userId}/${filename}`, archiveBuffer, "application/zip");
  return { url, filename, count: logos.length };
}
