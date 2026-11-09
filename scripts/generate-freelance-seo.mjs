import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = resolve(root, "dist");
const metadataPath = resolve(root, "src/features/freelance/seoMetadata.json");
const metadata = JSON.parse(await readFile(metadataPath, "utf8"));
const sourceHtml = await readFile(resolve(dist, "index.html"), "utf8");
const defaultTitle = sourceHtml.match(/<title>([\s\S]*?)<\/title>/i)?.[1];
const defaultDescription = sourceHtml.match(
  /<meta\s+name="description"\s+content="([^"]*)"\s*\/?>/i
)?.[1];

if (!defaultTitle || !defaultDescription) {
  throw new Error("Could not read the default title and description from dist/index.html");
}

function escapeAttribute(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function setDefaultHeadAttributes(html, title, description) {
  const attributes = `data-default-title="${escapeAttribute(title)}" data-default-description="${escapeAttribute(description)}"`;
  return html.replace(/<html\b([^>]*)>/i, (_match, existing) => {
    const clean = existing
      .replace(/\sdata-default-title="[^"]*"/i, "")
      .replace(/\sdata-default-description="[^"]*"/i, "");
    return `<html${clean} ${attributes}>`;
  });
}

function renderPageHtml(title, description) {
  const escapedTitle = escapeAttribute(title);
  const escapedDescription = escapeAttribute(description);
  let html = sourceHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapedDescription}" />`
  );
  if (html === sourceHtml || !html.includes(`<title>${escapedTitle}</title>`)) {
    throw new Error(`Could not apply SEO metadata for "${title}"`);
  }
  if (!/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i.test(html)) {
    throw new Error(`Could not set meta description for "${title}"`);
  }
  return setDefaultHeadAttributes(html, defaultTitle, defaultDescription);
}

const routes = [
  ["/freelance/", metadata.home],
  ["/freelance/agents/", metadata.agents],
  ["/freelance/diagnosis/", metadata.diagnosis],
  ["/freelance/guide/", metadata.guide],
  ["/freelance/guide/java/", metadata.javaGuide],
];

for (const [route, page] of routes) {
  const output = resolve(dist, `.${route}`, "index.html");
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, renderPageHtml(page.title, page.description));
  console.log(`Generated SEO entry HTML: ${route}`);
}

await writeFile(
  resolve(dist, "index.html"),
  setDefaultHeadAttributes(sourceHtml, defaultTitle, defaultDescription)
);
