import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
test("isolated studio", async (t) => {
  const password = randomUUID(),
    origin = "http://localhost:39194";
  const server = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      ADMIN_PASSWORD: password,
      DB_FILE: ":memory:",
      PORT: "39194",
      SITE_URL: origin,
      SMTP_URL: "",
    },
  });
  t.after(() => server.kill());
  await once(server.stdout, "data");
  const admin = {
    authorization:
      "Basic " + Buffer.from("admin:" + password).toString("base64"),
    origin,
  };
  async function request(path, status = 200, form, headers = {}) {
    const res = await fetch(origin + path, {
      redirect: "manual",
      headers,
      method: form ? "POST" : "GET",
      body: form && new URLSearchParams(form),
    });
    assert.equal(res.status, status, path);
    return res.text();
  }
  await t.test("public routes and SEO", async () => {
    for (const p of [
      "",
      "projects",
      "projects/studio",
      "experience",
      "analytics",
      "contact",
      "design",
      "development",
      "product",
      "marketing",
      "subscribe",
      "demo/frame",
      "demo/moss",
      "demo/toolaybox",
      "demo/tone",
      "demo/front-ad",
    ])
      await request("/" + p);
    assert.match(await request("/sitemap.xml"), /projects\/studio/);
    await request("/projects/unknown", 404);
  });
  await t.test("private drafts, preview, publishing and access", async () => {
    await request("/admin", 401);
    const draft = {
      slug: "new",
      name: "New",
      type: "도구",
      body: "Example",
      status: "베타",
      summary: "Test",
    };
    await request("/admin", 403, draft, {
      ...admin,
      origin: "https://example.org",
    });
    await request("/admin", 303, draft, admin);
    await request("/projects/new", 404);
    await request("/admin/preview/new", 200, null, admin);
    await request(
      "/admin",
      303,
      { ...draft, existing: "1", published: "on" },
      admin,
    );
    await request("/projects/new");
  });
  await t.test("contact validation and status", async () => {
    const data = {
      email: "test@example.org",
      kind: "구매·커스텀",
      project: "studio",
      message: "hello",
      consent: "on",
    };
    await request("/contact", 400, data);
    await request("/contact", 303, { ...data, project: "frame" });
    assert.match(await request("/admin", 200, null, admin), /hello/);
    await request("/admin", 303, { id: "1", status: "확인" }, admin);
    assert.doesNotMatch(await request("/analytics"), /test@example.org/);
  });
  await t.test("sandbox subscription lifecycle", async () => {
    const html = await request("/subscribe", 200, {
      email: "test@example.org",
      consent: "on",
    });
    const path = html.match(/\/manage\/[0-9a-f-]+/)[0];
    await request(path, 200, { action: "confirm" });
    assert.match(await request(path), /구독 해지/);
    assert.match(
      await request(path, 200, { action: "cancel" }),
      /현재 상태는 해지/,
    );
  });
  await t.test("CMS content, availability, and deletion", async () => {
    const banner = { section: "banner", id: "launch", name: "테스트" };
    await request("/admin/content", 401, banner);
    await request("/admin/content", 303, banner, admin);
    assert.doesNotMatch(await request("/"), /class="promo"/);
    await request(
      "/admin/content",
      303,
      { ...banner, enabled: "on", start: "2099-01-01" },
      admin,
    );
    assert.doesNotMatch(await request("/"), /class="promo"/);
    await request(
      "/admin/content",
      303,
      { ...banner, enabled: "on", url: "/projects/frame" },
      admin,
    );
    await request("/banner/launch", 302);
    await request(
      "/admin/content",
      303,
      { section: "kind", id: "채용 제안" },
      admin,
    );
    assert.doesNotMatch(await request("/contact"), /채용 제안/);
    await request(
      "/admin/content",
      303,
      { section: "career", id: "role", name: "테스트 이력", enabled: "on" },
      admin,
    );
    assert.match(await request("/experience"), /테스트 이력/);
    await request(
      "/admin/content",
      303,
      { section: "delete", id: "new", confirm: "new" },
      admin,
    );
    await request("/projects/new", 404);
    await request("/subscribe", 400, {
      settings: "1",
      consent: "on",
      email: "test@example.org",
    });
    assert.doesNotMatch(await request("/sitemap.xml"), /frame|admin/);
  });
});
