const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const publicDirectory = path.join(root, "public");
const outputDirectory = path.join(root, "dist");
const repositoryName = process.env.GITHUB_REPOSITORY?.split("/")[1];
const basePath = process.env.NOISEMAP_BASE_PATH || (repositoryName ? `/${repositoryName}/` : "/");
const apiBaseUrl = (process.env.NOISEMAP_API_BASE_URL || "").trim().replace(/\/+$/, "");
const routes = ["dashboard", "map", "analytics", "stations", "alerts", "sources", "about"];

if (!basePath.startsWith("/") || basePath.includes("..") || !basePath.endsWith("/")) {
  throw new Error("NOISEMAP_BASE_PATH must be an absolute path ending with /, such as /NoiseMap/.");
}

if (apiBaseUrl) {
  let parsedApiUrl;
  try {
    parsedApiUrl = new URL(apiBaseUrl);
  } catch {
    throw new Error("NOISEMAP_API_BASE_URL must be an absolute HTTP(S) URL.");
  }
  if (!["http:", "https:"].includes(parsedApiUrl.protocol)) {
    throw new Error("NOISEMAP_API_BASE_URL must use HTTP or HTTPS.");
  }
  if (process.env.NODE_ENV === "production" && ["localhost", "127.0.0.1", "::1"].includes(parsedApiUrl.hostname)) {
    throw new Error("A production NOISEMAP_API_BASE_URL cannot point to localhost.");
  }
}

fs.rmSync(outputDirectory, { recursive: true, force: true });
fs.cpSync(publicDirectory, outputDirectory, { recursive: true });

const indexPath = path.join(outputDirectory, "index.html");
const indexHtml = fs.readFileSync(indexPath, "utf8");
if (!indexHtml.includes('<base href="/">')) {
  throw new Error('The frontend entry point must contain <base href="/">.');
}
fs.writeFileSync(indexPath, indexHtml.replace('<base href="/">', `<base href="${basePath}">`), "utf8");
fs.writeFileSync(
  path.join(outputDirectory, "js", "config.js"),
  `window.NoiseMapConfig = ${JSON.stringify({ apiBaseUrl })};\n`,
  "utf8"
);

for (const route of routes) {
  const routeDirectory = path.join(outputDirectory, route);
  fs.mkdirSync(routeDirectory, { recursive: true });
  fs.copyFileSync(indexPath, path.join(routeDirectory, "index.html"));
}

console.log(`Built static frontend in ${outputDirectory} with base path ${basePath}`);
