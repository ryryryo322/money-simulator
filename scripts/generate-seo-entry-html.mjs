import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = resolve(root, "dist");
const simulatorMetadata = JSON.parse(
  await readFile(resolve(root, "src/lib/seo/pageMetadata.json"), "utf8")
);
const freelanceMetadata = JSON.parse(
  await readFile(resolve(root, "src/features/freelance/seoMetadata.json"), "utf8")
);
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

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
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

function setCanonical(html, canonical) {
  const link = `<link rel="canonical" href="${escapeAttribute(canonical)}" />`;
  const canonicalPattern = /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i;
  if (canonicalPattern.test(html)) {
    return html.replace(canonicalPattern, link);
  }
  if (!/<\/head>/i.test(html)) {
    throw new Error("Could not find </head> while setting canonical URL");
  }
  return html.replace(/<\/head>/i, `  ${link}\n  </head>`);
}

function addNoScriptSummary(html, title, description) {
  const rootElement = /<div id="root"><\/div>/i;
  if (!rootElement.test(html)) {
    throw new Error("Could not find the React root while adding the no-script summary");
  }
  const fallback = `<noscript><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><p>このページを利用するにはJavaScriptを有効にしてください。</p></main></noscript>`;
  return html.replace(rootElement, (match) => `${match}${fallback}`);
}

function renderPageHtml(page, canonical) {
  const escapedTitle = escapeAttribute(page.title);
  const escapedDescription = escapeAttribute(page.description);
  let html = sourceHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapedDescription}" />`
  );
  if (!html.includes(`<title>${escapedTitle}</title>`)) {
    throw new Error(`Could not apply SEO metadata for "${page.title}"`);
  }
  if (!/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i.test(html)) {
    throw new Error(`Could not set meta description for "${page.title}"`);
  }
  html = setCanonical(html, canonical);
  html = addNoScriptSummary(html, page.title, page.description);
  return setDefaultHeadAttributes(html, defaultTitle, defaultDescription);
}

// OGPはフリーランスナビのページだけに出力する（画像は未用意）
function addOpenGraph(html, page, canonical) {
  const type = /\/freelance\/guide\/.+/.test(canonical) ? "article" : "website";
  const tags = [
    ["og:type", type],
    ["og:site_name", "フリーランスナビ"],
    ["og:title", page.title],
    ["og:description", page.description],
    ["og:url", canonical],
  ]
    .map(([property, content]) => `<meta property="${property}" content="${escapeAttribute(content)}" />`)
    .join("\n    ");
  // ベースHTMLに同じOGPがある場合は取り除いてから追加する（重複防止）
  const base = html.replace(
    /[ \t]*<meta\b[^>]*\bproperty=["']og:(?:type|site_name|title|description|url)["'][^>]*>\r?\n?/gi,
    ""
  );
  return base.replace(/<\/head>/i, `  ${tags}\n  </head>`);
}

const origin = "https://r-tool-lab.jp";
const routes = [
  ...Object.entries(simulatorMetadata).map(([route, page]) => [route, page]),
  ["/freelance/", freelanceMetadata.home],
  ["/freelance/agents/", freelanceMetadata.agents],
  ["/freelance/diagnosis/", freelanceMetadata.diagnosis],
  ["/freelance/guide/", freelanceMetadata.guide],
  ["/freelance/guide/selection/", freelanceMetadata.selectionGuide],
  ["/freelance/guide/trust/", freelanceMetadata.trustGuide],
  ["/freelance/guide/java/", freelanceMetadata.javaGuide],
  ["/freelance/guide/remote/", freelanceMetadata.remoteGuide],
  ["/freelance/guide/regional/", freelanceMetadata.regionalGuide],
  ["/freelance/guide/experience/", freelanceMetadata.experienceGuide],
];

for (const [route, page] of routes) {
  const output = route === "/" ? resolve(dist, "index.html") : resolve(dist, `.${route}`, "index.html");
  const path = route === "/" ? "/" : `${route.replace(/\/+$/, "")}/`;
  const canonical = `${origin}${path}`;
  if (route !== "/") {
    await mkdir(dirname(output), { recursive: true });
  }
  const html = renderPageHtml(page, canonical);
  await writeFile(output, route.startsWith("/freelance/") ? addOpenGraph(html, page, canonical) : html);
  console.log(`Generated SEO entry HTML: ${route}`);
}
