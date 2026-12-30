import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, writeFile, copyFile } from "node:fs/promises";
import { seed, roles } from "./projects.js";

// Render only public seed content, isolated from any live database or credentials.
const base = "https://hanyisy.github.io/hyestudio";
const server = spawn(process.execPath, ["server.js"], {
  env: {
    PORT: "39195",
    DB_FILE: ":memory:",
    SITE_URL: base,
    CONTACT_EMAIL: "",
    SMTP_URL: "",
    ADMIN_PASSWORD: "",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
const routes = [
  "",
  "projects",
  "experience",
  "analytics",
  "contact",
  "subscribe",
  ...Object.keys(roles),
  ...seed.filter((p) => p.published).map((p) => "projects/" + p.slug),
  ...seed
    .slice(0, 5)
    .filter((p) => p.published)
    .map((p) => "demo/" + p.slug),
];
try {
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Preview server exited");
    }),
  ]);
  await mkdir("docs", { recursive: true });
  for (const file of [
    "app.js",
    "style.css",
    "cover.webp",
    "inter.woff2",
    "kr.woff2",
    ...routes,
  ]) {
    const response = await fetch("http://localhost:39195/" + file);
    if (!response.ok) throw Error(file);
    if (!routes.includes(file)) {
      await writeFile(
        "docs/" + file,
        file === "style.css"
          ? (await response.text())
              .replaceAll("url(/", "url(")
              .replaceAll('src="/cover.webp"', 'src$="cover.webp"')
          : Buffer.from(await response.arrayBuffer()),
      );
      continue;
    }
    const prefix = file ? "../".repeat(file.split("/").length) : "./";
    let html = (await response.text())
      .replace("/out/studio", "/")
      .replace(
        /(href|src)="\/([^"?]*)(\?[^"]*)?"/g,
        (_, attr, path, query = "") =>
          attr +
          '="' +
          prefix +
          path +
          (path && routes.includes(path) ? "/" : "") +
          query +
          '"',
      );
    if (["contact", "subscribe", "analytics"].includes(file)) {
      html = html.replace(
        /<\/h1>[\s\S]*?<\/main>/,
        '</h1><p>GitHub Pages 미리보기에서는 문의 접수, 구독 및 실시간 통계를 지원하지 않습니다.</p><a href="../">갤러리로 돌아가기 →</a></main>',
      );
    }
    await mkdir("docs/" + file, { recursive: true });
    await writeFile("docs/" + file + "/index.html", html);
    if (!file) await writeFile("index.html", html.replace("<head>", '<head><base href="./docs/">'));
  }
  await writeFile("docs/.nojekyll", "");
  await copyFile(
    "node_modules/pretendard/dist/LICENSE.txt",
    "docs/Pretendard-LICENSE.txt",
  );
  await copyFile(
    "node_modules/@fontsource-variable/inter/LICENSE",
    "docs/Inter-LICENSE.txt",
  );
} finally {
  server.kill();
}
