import { periods } from "./dashboard.js";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import { roles, seed, types } from "./projects.js";
import {
  topics,
  fields,
  cases,
  careers,
  promo,
  skills,
  active,
} from "./content.js";
const preview = process.env.STATIC_PREVIEW === "1";
if (!preview && process.env.DB_FILE !== ":memory:" && existsSync(".env"))
  process.loadEnvFile();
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
db.exec(`CREATE TABLE IF NOT EXISTS content(section TEXT,id TEXT,json TEXT,PRIMARY KEY(section,id));
CREATE TABLE IF NOT EXISTS preferences(token TEXT PRIMARY KEY,choices TEXT);
CREATE TABLE IF NOT EXISTS initialized(version INTEGER PRIMARY KEY)`);
if (!all("SELECT * FROM initialized").length) {
  if (!all("SELECT slug FROM projects").length)
    seed.forEach((p) => save({ ...p, ...cases[p.slug] }));
  run("INSERT INTO initialized VALUES(1)");
}
const settings = (section, defaults) => {
  const entries = all("SELECT json FROM content WHERE section=?", section).map(
    (x) => JSON.parse(x.json),
  );
  return [
    ...entries,
    ...defaults.filter((x) => !entries.some((y) => y.id === x.id)),
  ];
};
const choices = (b) => topics.flatMap((_, i) => (b["topic" + i] ? [i] : []));
const preferences = (token) =>
  JSON.parse(
    all("SELECT choices FROM preferences WHERE token=?", token)[0]?.choices ||
      "[0]",
  );
const safeUrl = (v) =>
  !v || (/^https:\/\//.test(v) && URL.canParse(v) && !/[\s\\]/.test(v));

const log = (kind, item = "") =>
  run("INSERT INTO events(kind,item) VALUES(?,?)", kind, item);
const mediaLabels = {
  service: "서비스 화면",
  device: "PC와 모바일",
  feature: "주요 기능",
  process: "제작 과정",
  comparison: "개선 전후",
  design: "디자인 시안",
  evidence: "운영 성과 자료",
};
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
  "기타 문의",
  "구매·커스텀",
  "솔루션 라이선스 구매",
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
  if (q.method === "POST" && !q.body) return r.sendStatus(400);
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
    .map((row) => {
      const p = JSON.parse(row.json);
      // Untouched legacy examples can use new case copy without rewriting stored records.
      return p.sample && !p.existing ? { ...cases[p.slug], ...p } : p;
    })
    .sort((a, b) => a.order - b.order);
  q.projects = projects;
  const list = projects.filter((p) => p.published);
  const banners = settings(
    "banner",
    list.some((p) => p.slug === "frame" && p.sample) ? [promo] : [],
  );
  const history = settings("career", careers);
  r.locals = {
    preview,
    topics,
    fields,
    skills: {
      ...skills,
      ...Object.fromEntries(settings("skill", []).map((x) => [x.id, x.name])),
    },
    mediaLabels,
    periods,
    reel: settings("reel", [{ id: "home", enabled: true }])[0],
    banners,
    history,
    active,
    blocked: settings("kind", [])
      .filter((x) => !x.enabled)
      .map((x) => x.id),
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
      .filter((p) => p.indexable && !p.sample)
      .map((p) => "/projects/" + p.slug),
  ];
  r.type("xml").send(
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      paths.map((x) => "<url><loc>" + base + x + "</loc></url>").join("") +
      "</urlset>",
  );
});
// Optional session estimate. No persistent identifier or raw referrer is recorded.
function visit(q, r, next) {
  if (process.env.COUNT_SESSIONS === "1" && !preview && q.method === "GET") {
    if (!/(?:^|; *)studio_seen=1(?:;|$)/.test(q.headers.cookie || ""))
      log("방문 세션");
    r.cookie("studio_seen", "1", {
      maxAge: 1800000,
      httpOnly: true,
      sameSite: "lax",
      secure: base.startsWith("https:"),
    });
  }
  next();
}
app.get(
  ["/projects/:slug", "/demo/:slug", "/out/:slug"],
  visit,
  (q, r, next) => {
    const p = r.locals.list.find((x) => x.slug === q.params.slug);
    if (!p) return next();
    if (q.path.startsWith("/out/") && q.query.demo === "1" && p.demo) {
      log("데모", p.slug);
      return r.redirect(p.demo);
    }
    if (q.path.startsWith("/out/")) {
      if (!p.link) return next();
      log("외부 이동", p.slug);
      return r.redirect(p.link);
    }
    const demo = q.path.startsWith("/demo/");
    if (demo && !seed.slice(0, 5).some((x) => x.slug === p.slug)) return next();
    log(demo ? "데모" : "상세", p.slug);
    r.render("index", {
      p,
      title: p.name,
      privatePage: demo || p.sample || !p.indexable,
    });
  },
);
app.post("/contact", (q, r) => {
  const { kind, project, email, message, consent } = q.body;
  const p = r.locals.list.find((x) => x.slug === project);
  if (
    !valid(email) ||
    !consent ||
    !message?.trim() ||
    message.length > 3000 ||
    !kinds.includes(kind) ||
    r.locals.blocked.includes(kind) ||
    (p && !p.sale && !p.inquiry) ||
    (project && !p) ||
    (kinds.slice(-2).includes(kind) && !p?.sale)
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
  const picked = choices(q.body);
  if (q.body.settings && !picked.length) return bad(r);
  const suffix = "?topics=" + (picked.length ? picked : [0]).join(",");
  const email = q.body.email?.trim().toLowerCase();
  if (!valid(email) || !q.body.consent) return bad(r);
  if (!mail) {
    const token = randomUUID();
    run(
      "INSERT INTO subs(email,token,status) VALUES(?,?,'대기')",
      "test-" + token,
      token,
    );
    return r.render("index", { token: token + suffix, privatePage: true });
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
    text: "구독 확인 또는 해지 " + base + "/manage/" + token + suffix,
  });
  notice(r, "이메일로 보낸 링크에서 구독을 확인하거나 해지하세요.");
});
app.get("/manage/:token", (q, r) => {
  r.set("Cache-Control", "no-store");
  const [sub] = all("SELECT status FROM subs WHERE token=?", q.params.token);
  if (!sub) return notice(r, "유효하지 않은 링크입니다.", 404);
  r.render("index", {
    title: "Subscribe",
    sub,
    checked:
      sub.status !== "구독" && typeof q.query.topics === "string"
        ? q.query.topics.split(",").map(Number)
        : preferences(q.params.token),
    privatePage: true,
  });
});
app.post("/manage/:token", (q, r) => {
  const [old] = all(
    "SELECT status,email FROM subs WHERE token=?",
    q.params.token,
  );
  const picked = choices(q.body);
  if (
    !old ||
    !["confirm", "cancel"].includes(q.body.action) ||
    (q.body.settings && q.body.action === "confirm" && !picked.length)
  )
    return bad(r);
  const status = q.body.action === "confirm" ? "구독" : "해지";
  if (status === "구독")
    run(
      "INSERT OR REPLACE INTO preferences VALUES(?,?)",
      q.params.token,
      JSON.stringify(picked.length ? picked : [0]),
    );
  if (status !== old.status) {
    run(
      "UPDATE subs SET status=?,created=CURRENT_TIMESTAMP WHERE token=?",
      status,
      q.params.token,
    );
    log(valid(old.email) ? status : "테스트 " + status);
  }
  notice(r, "구독 상태가 변경되었습니다. 현재 상태는 " + status + "입니다.");
});
app.get("/admin/preview/:slug", (q, r, next) => {
  const p = q.projects.find((x) => x.slug === q.params.slug);
  if (!p) return next();
  r.render("index", { title: p.name, p, privatePage: true });
});
app.post("/admin/announce", async (q, r) => {
  const p = r.locals.list.find((x) => x.slug === q.body.slug && !x.sample);
  if (!mail || !p || !q.body.confirm || !topics[Number(q.body.topic ?? 0)])
    return bad(r);
  let sent = 0,
    failed = 0;
  for (const { email, token } of all(
    "SELECT email,token FROM subs WHERE status='구독'",
  )) {
    if (
      !valid(email) ||
      !preferences(token).includes(Number(q.body.topic ?? 0))
    )
      continue;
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
app.post("/admin/content", (q, r) => {
  const { section, id, ...v } = q.body;
  if (section === "unsubscribe") {
    if (
      !id ||
      v.confirm !== "on" ||
      !run(
        "UPDATE subs SET status='해지', created=CURRENT_TIMESTAMP WHERE rowid=? AND status='구독'",
        id,
      ).changes
    )
      return bad(r);
    log("관리자 해지");
    return r.redirect(303, "/admin");
  }
  if (section === "reel") {
    if (id !== "home" || ![v.video, v.image].every(safeUrl)) return bad(r);
    run(
      "INSERT OR REPLACE INTO content VALUES(?,?,?)",
      section,
      id,
      JSON.stringify({
        id,
        video: v.video,
        image: v.image,
        enabled: !!v.enabled,
      }),
    );
  } else if (section === "delete") {
    if (q.body.confirm !== id || !q.projects.some((p) => p.slug === id))
      return bad(r);
    run("DELETE FROM projects WHERE slug=?", id);
  } else {
    if (
      !["career", "banner", "kind", "skill"].includes(section) ||
      (section === "skill" && !Object.hasOwn(roles, id)) ||
      (section === "kind"
        ? !kinds.includes(id)
        : !v.name?.trim() || !/^[-a-z0-9]+$/.test(id))
    )
      return bad(r);
    if (
      !id ||
      (section === "banner" &&
        ((v.mobile && !v.image) || (v.image && !v.alt?.trim())))
    )
      return bad(r);
    if (
      ![v.image, v.mobile].every(safeUrl) ||
      (!safeUrl(v.url) && !/^\/(projects|demo)\/[a-z0-9-]+$/.test(v.url)) ||
      (v.start && v.end && v.start > v.end)
    )
      return bad(r);
    run(
      "INSERT OR REPLACE INTO content VALUES(?,?,?)",
      section,
      id,
      JSON.stringify({ ...v, id, order: Number(v.order) || 0 }),
    );
  }
  log(section, id);
  r.redirect(303, "/admin");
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
      ![b.demo, b.repo, b.detail, b.share].every(safeUrl) ||
      (b.screen !== "/toolaybox-demo.png" && !safeUrl(b.screen)) ||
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
    const media = [];
    for (const group of Object.keys(mediaLabels)) {
      const field = "media_" + group;
      for (const line of (b[field] || "").split("\n")) {
        if (!line.trim()) continue;
        const [src, alt, ...text] = line.split("|").map((x) => x.trim());
        if (!src || !safeUrl(src) || !alt) return bad(r);
        media.push({ group, src, alt, caption: text.join(" | ") });
      }
      delete b[field];
    }
    const p = { ...b, media, order: Number(b.order) || 0 };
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
    deliveries: all(
      "SELECT kind,item,created FROM events WHERE kind IN ('소식 발송','발송 오류') ORDER BY rowid DESC LIMIT 100",
    ),
    inbox: all("SELECT * FROM inbox ORDER BY id DESC"),
    totals: all(
      "SELECT sum(kind<>'방문 세션') views,sum(kind='방문 세션') visits FROM events WHERE kind IN ('페이지','상세','데모','방문 세션')",
    )[0],
    subs: all(
      "SELECT subs.rowid AS id,email,status,created,choices FROM subs LEFT JOIN preferences USING(token)",
    ),
    stats: all("SELECT kind,item,count(*) n FROM events GROUP BY kind,item"),
  }),
);
app.get("/banner/:id", (q, r, next) => {
  const x = active(r.locals.banners).find((b) => b.id === q.params.id);
  if (!x?.url) return next();
  log("배너 클릭", x.id);
  r.redirect(x.url);
});
app.get(Object.keys(pages), visit, (q, r) => {
  log("페이지", q.path);
  const host = URL.canParse(q.headers.referer)
    ? new URL(q.headers.referer).hostname
    : "";
  if (host && host !== q.hostname)
    log("유입", /google|naver|bing|daum/.exec(host)?.[0] || "기타");
  if (q.path === "/")
    for (const x of active(r.locals.banners)) log("배너 제공", x.id);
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
