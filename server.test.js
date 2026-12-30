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
});
