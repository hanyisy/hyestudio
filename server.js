import express from "express";
import { rateLimit } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import { roles, seed, types } from "./projects.js";
if (existsSync(".env")) process.loadEnvFile();
const {
  PORT = 3000,
  SITE_URL,
  CONTACT_EMAIL,
  ADMIN_PASSWORD,
  SMTP_URL,
  MAIL_FROM,
  DB_FILE,
} = process.env;
const base = SITE_URL || "http://localhost:" + PORT;
const mail =
  SMTP_URL && SITE_URL && MAIL_FROM
    ? nodemailer.createTransport(SMTP_URL)
    : null;
mkdirSync("data", { recursive: true, mode: 0o700 });
const db = new DatabaseSync(DB_FILE || "data/studio.db");
db.exec(`CREATE TABLE IF NOT EXISTS projects(slug TEXT PRIMARY KEY,json TEXT);
CREATE TABLE IF NOT EXISTS inbox(id INTEGER PRIMARY KEY,email TEXT,kind TEXT,project TEXT,message TEXT,status TEXT DEFAULT '신규',created DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS subs(email TEXT PRIMARY KEY,token TEXT UNIQUE,status TEXT,created DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS events(kind TEXT,item TEXT,created DEFAULT CURRENT_TIMESTAMP)`);
const run = (sql, ...params) => db.prepare(sql).run(...params);
const all = (sql, ...params) => db.prepare(sql).all(...params);
const save = (p) =>
  run("INSERT OR REPLACE INTO projects VALUES(?,?)", p.slug, JSON.stringify(p));
if (!all("SELECT slug FROM projects").length) seed.forEach(save);
const log = (kind, item = "") =>
  run("INSERT INTO events(kind,item) VALUES(?,?)", kind, item);
const pages = {
  "/": "Project Gallery",
  "/projects": "All Projects",
  "/experience": "Experience",
  "/analytics": "Analytics",
  "/contact": "Contact",
  "/subscribe": "Subscribe",
  "/admin": "Studio Admin",
};
for (const [key, value] of Object.entries(roles)) pages["/" + key] = value;
const kinds = [
  "채용 제안",
  "포트폴리오 제작",
  "브랜드 홈페이지 제작",
  "서비스 제작",
  "협업 제안",
  "구매·커스텀",
];
const states = ["신규", "확인", "답변", "종료"];
const app = express();
app.set("view engine", "ejs");
app.use(express.static("public"));
app.get("/inter.woff2", (q, r) =>
  r.sendFile(
    "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
    { root: process.cwd() },
  ),
);
app.get("/kr.woff2", (q, r) =>
  r.sendFile(
    "node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
    { root: process.cwd() },
  ),
);
app.use(express.urlencoded({ extended: false, limit: "32kb" }));
const limit = rateLimit({
  windowMs: 600000,
  limit: 25,
  message: "잠시 후 다시 시도해 주세요.",
});
app.use((q, r, next) => {
  r.set("Referrer-Policy", "no-referrer");
  if (q.method === "POST") {
    if (
      q.headers["sec-fetch-site"] === "cross-site" ||
      Object.values(q.body || {}).some((v) => typeof v !== "string")
    )
      return r.sendStatus(403);
    return limit(q, r, next);
  }
  next();
});
app.use(
  "/admin",
  rateLimit({ windowMs: 600000, limit: 40, skipSuccessfulRequests: true }),
  (q, r, next) => {
    r.set({
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      "X-Frame-Options": "DENY",
    });
    if (!ADMIN_PASSWORD)
      return r.status(503).send("관리자 인증 설정이 필요합니다.");
    if (
      q.headers.authorization !==
      "Basic " + Buffer.from("admin:" + ADMIN_PASSWORD).toString("base64")
    )
      return r.set("WWW-Authenticate", 'Basic realm="Studio"').sendStatus(401);
    if (q.method === "POST" && q.headers.origin !== base)
      return r.sendStatus(403);
    next();
  },
);
app.use((q, r, next) => {
  const projects = all("SELECT json FROM projects")
    .map((row) => JSON.parse(row.json))
    .sort((a, b) => a.order - b.order);
  q.projects = projects;
  const list = projects.filter((p) => p.published);
  r.locals = {
    roles,
    types,
    base,
    list,
    kinds,
    states,
    path: q.path,
    role: q.path.slice(1),
    title: pages[q.path],
    p: null,
    contact: CONTACT_EMAIL,
    notice: "",
    selected: q.query.project,
    mail: !!mail,
    token: "",
    privatePage: false,
  };
  next();
});
const notice = (r, msg, code = 200) =>
  r
    .status(code)
    .render("index", { title: "Hye Studio", notice: msg, privatePage: true });
const bad = (r) => notice(r, "입력 정보와 동의 항목을 확인해 주세요.", 400);
app.get("/robots.txt", (q, r) =>
  r
    .type("text")
    .send(
      "User-agent: *\nDisallow: /admin\nDisallow: /manage/\nSitemap: " +
        base +
        "/sitemap.xml",
    ),
);
app.get("/sitemap.xml", (q, r) => {
  const paths = [
    ...Object.keys(pages).filter((x) => x != "/admin"),
    ...r.locals.list
      .filter((p) => p.indexable)
      .map((p) => "/projects/" + p.slug),
  ];
  r.type("xml").send(
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      paths.map((x) => "<url><loc>" + base + x + "</loc></url>").join("") +
      "</urlset>",
  );
});
app.get(["/projects/:slug", "/demo/:slug", "/out/:slug"], (q, r, next) => {
  const p = r.locals.list.find((x) => x.slug === q.params.slug);
  if (!p) return next();
  if (q.path.startsWith("/out/")) {
    if (!p.link) return next();
    log("외부 이동", p.slug);
    return r.redirect(p.link);
  }
  const demo = q.path.startsWith("/demo/");
  if (demo && !seed.slice(0, 5).some((x) => x.slug === p.slug)) return next();
  log(demo ? "데모" : "상세", p.slug);
  r.render("index", { p, title: p.name, privatePage: demo || !p.indexable });
});
app.post("/contact", (q, r) => {
  const { kind, project, email, message, consent } = q.body;
  const p = r.locals.list.find((x) => x.slug === project);
  if (
    !valid(email) ||
    !consent ||
    !message?.trim() ||
    message.length > 3000 ||
    !kinds.includes(kind) ||
    (project && !p) ||
    (kind === kinds.at(-1) && !p?.sale)
  )
    return bad(r);
  run(
    "INSERT INTO inbox(email,kind,project,message) VALUES(?,?,?,?)",
    email,
    kind,
    project || "",
    message,
  );
  log("문의", kind);
  r.redirect(303, "/contact?sent=1");
});
function valid(value) {
  return (
    value?.length <= 254 && /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(value)
  );
}
app.post("/subscribe", async (q, r) => {
  const email = q.body.email?.trim().toLowerCase();
  if (!valid(email) || !q.body.consent) return bad(r);
  if (!mail) {
    const token = randomUUID();
    run(
      "INSERT INTO subs(email,token,status) VALUES(?,?,'대기')",
      "test-" + token,
      token,
    );
    return r.render("index", { token, privatePage: true });
  }
  run(
    "INSERT OR IGNORE INTO subs(email,token,status) VALUES(?,?,'대기')",
    email,
    randomUUID(),
  );
  const [{ token }] = all("SELECT token FROM subs WHERE email=?", email);
  log("구독 링크 요청");

  await mail.sendMail({
    from: MAIL_FROM,
    to: email,
    subject: "Hye Studio 구독 관리",
    text: "구독 확인 또는 해지 " + base + "/manage/" + token,
  });
  notice(r, "이메일로 보낸 링크에서 구독을 확인하거나 해지하세요.");
});
app.get("/manage/:token", (q, r) => {
  r.set("Cache-Control", "no-store");
  const [sub] = all("SELECT status FROM subs WHERE token=?", q.params.token);
  if (!sub) return notice(r, "유효하지 않은 링크입니다.", 404);
  r.render("index", { title: "Subscribe", sub, privatePage: true });
});
app.post("/manage/:token", (q, r) => {
  const status = q.body.action === "confirm" ? "구독" : "해지";
  if (
    !run(
      "UPDATE subs SET status=?,created=CURRENT_TIMESTAMP WHERE token=? AND status<>?",
      status,
      q.params.token,
      status,
    ).changes
  )
    return bad(r);
  log(status);
  notice(r, "구독 상태가 변경되었습니다. 현재 상태는 " + status + "입니다.");
});
app.get("/admin/preview/:slug", (q, r, next) => {
  const p = q.projects.find((x) => x.slug === q.params.slug);
  if (!p) return next();
  r.render("index", { title: p.name, p, privatePage: true });
});
app.post("/admin/announce", async (q, r) => {
  const p = r.locals.list.find((x) => x.slug === q.body.slug && !x.sample);
  if (!mail || !p || !q.body.confirm) return bad(r);
  let sent = 0,
    failed = 0;
  for (const { email, token } of all(
    "SELECT email,token FROM subs WHERE status='구독'",
  )) {
    if (!valid(email)) continue;
    try {
      await mail.sendMail({
        from: MAIL_FROM,
        to: email,
        subject: "Hye Studio · " + p.name,
        text: [
          p.summary,
          base + "/projects/" + p.slug,
          "구독 관리 및 해지 " + base + "/manage/" + token,
        ].join("\n"),
      });
      sent++;
      log("소식 발송", p.slug);
    } catch {
      failed++;
      log("발송 오류", p.slug);
    }
  }
  notice(r, "발송 " + sent + "건, 실패 " + failed + "건");
});
app.post("/admin", (q, r) => {
  const b = q.body;
  if (b.id) {
    if (!states.includes(b.status)) return bad(r);
    run("UPDATE inbox SET status=? WHERE id=?", b.status, b.id);
  } else {
    if (
      !b.slug ||
      !/^[a-z0-9-]+$/.test(b.slug) ||
      !types.includes(b.type) ||
      !b.name?.trim() ||
      !b.summary ||
      !b.body ||
      !b.status ||
      ![b.image, b.link].every(
        (x) =>
          !x ||
          /^https:\/\/[^\s]+$/.test(x) ||
          ["/", "/cover.webp"].includes(x),
      )
    )
      return bad(r);
    if (!q.projects.some((x) => x.slug === b.slug) && b.existing === "1")
      return bad(r);
    if (q.projects.some((x) => x.slug === b.slug) && b.existing !== "1")
      return bad(r);
    const p = { ...b, order: Number(b.order) || 0 };
    for (const k of ["published", "indexable", "sample", "sale"]) p[k] = !!b[k];
    if (p.slug === "studio") p.sale = false;
    save(p);
    log("편집", p.slug);
  }
  r.redirect(303, "/admin");
});
app.get("/admin", (q, r) =>
  r.render("index", {
    privatePage: true,
    projects: q.projects,
    inbox: all("SELECT * FROM inbox ORDER BY id DESC"),
    subs: all("SELECT email,status,created FROM subs"),
    stats: all("SELECT kind,item,count(*) n FROM events GROUP BY kind,item"),
  }),
);
app.get(Object.keys(pages), (q, r) => {
  log("페이지", q.path);
  r.render("index", {
    sent: q.query.sent === "1",
    stats: all(
      "SELECT kind,count(*) n FROM events WHERE kind IN ('페이지','상세','데모','외부 이동') GROUP BY kind",
    ),
  });
});
app.use((q, r) => notice(r, "404 · 페이지를 찾을 수 없습니다.", 404));
app.use((err, q, r, next) =>
  notice(r, "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.", 500),
);
app.listen(PORT, () => console.log(base));
