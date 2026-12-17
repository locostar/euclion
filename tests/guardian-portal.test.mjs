import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

test("guardian invitations and data access are isolated, one-time and revocable", async () => {
  const bundle = await build({
    entryPoints: ["tests/academy-test-worker.ts"], bundle: true, format: "esm", platform: "browser",
    external: ["node:*"], conditions: ["workerd", "worker", "browser"], target: "es2022", write: false,
    tsconfig: "tsconfig.json",
    plugins: [{ name: "test-context", setup(builder) {
      builder.onResolve({ filter: /^@opennextjs\/cloudflare$/ }, () => ({ path: new URL("./academy-test-context.ts", import.meta.url).pathname }));
    } }],
  });
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true, script: bundle.outputFiles[0].text, compatibilityDate: "2026-11-17",
    compatibilityFlags: ["nodejs_compat"], d1Databases: ["DB"],
    bindings: { BETTER_AUTH_URL: "https://example.test", BETTER_AUTH_SECRET: "a-test-secret-at-least-32-bytes-long" },
  }));
  try {
    const db = await mf.getD1Database("DB");
    for (const migration of ["0000_worthless_menace.sql", "0001_complete_toxin.sql", "0002_ambitious_nicolaos.sql", "0003_youthful_taskmaster.sql", "0004_happy_silver_samurai.sql", "0005_lazy_felicia_hardy.sql", "0006_solid_donald_blake.sql", "0013_academy_join_codes.sql", "0014_sales_dashboard.sql", "0017_guardian_portal.sql"]) {
      const sql = await readFile(new URL(`../migrations/${migration}`, import.meta.url), "utf8");
      await db.batch(sql.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean).map((s) => db.prepare(s)));
    }
    async function call(path, body, cookie, method, origin = "https://example.test", ip = "192.0.2.1") {
      return mf.dispatchFetch(`https://example.test${path}`, {
        method: method ?? (body === undefined ? "GET" : "POST"),
        headers: { origin, "content-type": "application/json", "cf-connecting-ip": ip, ...(cookie ? { cookie } : {}) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    }
    let signupIp = 10;
    async function signup(email) {
      const response = await call("/api/auth/sign-up/email", { name: email, email, password: "test-password-1234" }, null, "POST", "https://example.test", `192.0.2.${signupIp++}`);
      assert.equal(response.status, 200, await response.clone().text());
      const cookie = response.headers.get("set-cookie")?.split(";")[0];
      assert.ok(cookie);
      return cookie;
    }
    async function createAcademy(owner, name) {
      const response = await call("/api/academy", { name }, owner);
      assert.equal(response.status, 201, await response.clone().text());
      return (await response.json()).id;
    }
    async function invite(owner, studentId) {
      const response = await call("/api/guardian/manage", { studentId }, owner);
      assert.equal(response.status, 201, await response.clone().text());
      assert.equal(response.headers.get("cache-control"), "private, no-store");
      const result = await response.json();
      assert.match(result.code, /^[0-9A-F]{8}(?:-[0-9A-F]{8}){3}$/);
      assert.ok(result.expiresAt > Date.now());
      return result.code;
    }
    const owner = await signup("owner@example.test");
    const org = await createAcademy(owner, "First Academy");
    const otherOwner = await signup("otherowner@example.test");
    const otherOrg = await createAcademy(otherOwner, "Other Academy");
    const parent = await signup("parent@example.test");
    const parent2 = await signup("parent2@example.test");
    const outsider = await signup("outsider@example.test");
    const parentId = (await db.prepare("SELECT id FROM user WHERE email = ?").bind("parent@example.test").first()).id;
    const parent2Id = (await db.prepare("SELECT id FROM user WHERE email = ?").bind("parent2@example.test").first()).id;
    await db.prepare("INSERT INTO member (id, organization_id, user_id, role, created_at) VALUES (?, ?, ?, 'member', ?)")
      .bind("member", org, parent2Id, Date.now()).run();
    await db.prepare("UPDATE session SET active_organization_id = ? WHERE user_id = ?").bind(org, parent2Id).run();
    for (const [id, organization] of [["child1", org], ["child2", org], ["otherchild", otherOrg]]) {
      await db.prepare("INSERT INTO students (id, organization_id, name, enrolled_on, status) VALUES (?, ?, ?, '2026-01-01', 'active')")
        .bind(id, organization, id).run();
    }
    assert.equal((await call("/api/guardian/children")).status, 401);
    assert.equal((await call("/api/guardian/claim", { code: "x" })).status, 401);
    assert.equal((await call("/api/guardian/manage?studentId=child1", undefined, parent2)).status, 403);
    assert.equal((await call("/api/guardian/manage", { studentId: "child1" }, parent2)).status, 403);
    assert.equal((await call("/api/guardian/manage", { studentId: "otherchild" }, owner)).status, 404);
    assert.equal((await call("/api/guardian/manage", { studentId: "child1" }, owner, "POST", "https://evil.test")).status, 403);
    assert.equal((await call("/api/guardian/children?studentId=child1", undefined, outsider)).status, 404);

    const code = await invite(owner, "child1");
    assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM guardian_invitation WHERE code_hash = ?").bind(code).first()).n, 0);
    assert.equal((await call("/api/guardian/claim", { code }, parent, "POST", "https://evil.test")).status, 403);
    let response = await call("/api/guardian/claim", { code: code.toLowerCase() }, parent);
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal((await call("/api/guardian/claim", { code }, outsider)).status, 400);
    assert.equal((await call("/api/guardian/children", undefined, parent)).headers.get("cache-control"), "private, no-store");
    assert.deepEqual((await (await call("/api/guardian/children", undefined, parent)).json()).children.map((c) => c.id), ["child1"]);
    assert.deepEqual((await (await call("/api/guardian/children", undefined, outsider)).json()).children, []);
    assert.equal((await call("/api/guardian/children?studentId=child2", undefined, parent)).status, 404);

    const secondCode = await invite(owner, "child1");
    assert.equal((await call("/api/guardian/claim", { code: secondCode }, parent)).status, 400);
    assert.equal((await call("/api/guardian/claim", { code: secondCode }, parent2)).status, 200);
    const siblingCode = await invite(owner, "child2");
    assert.equal((await call("/api/guardian/claim", { code: siblingCode }, parent)).status, 200);
    const otherCode = await invite(otherOwner, "otherchild");
    assert.equal((await call("/api/guardian/claim", { code: otherCode }, parent)).status, 200);
    assert.equal((await (await call("/api/guardian/children", undefined, parent)).json()).children.length, 3);

    const now = Date.now();
    await db.prepare("INSERT INTO seat_occupancy (id, organization_id, room_number, seat_number, student_id, student_name, status, entered_at, is_demo) VALUES ('seat', ?, 1, 1, 'child1', 'child1', 'present', ?, 0)").bind(org, now).run();
    for (const [id, student, period, amount, status] of [["c1", "child1", "2024-01", 100, "paid"], ["c2", "child1", "2025-01", 200, "unpaid"], ["c3", "child2", "2026-01", 900, "unpaid"]]) {
      await db.prepare("INSERT INTO tuition_charges (id, organization_id, student_id, billing_period, amount, due_date, status, memo) VALUES (?, ?, ?, ?, ?, ?, ?, 'INTERNAL MEMO')")
        .bind(id, org, student, period, amount, `${period}-10`, status).run();
    }
    response = await call("/api/guardian/children?studentId=child1", undefined, parent);
    const details = await response.json();
    assert.equal(details.seat.status, "present");
    assert.equal(details.seat.enteredAt, now);
    assert.deepEqual(details.charges.map((c) => c.amount), [200, 100]);
    assert.ok(!JSON.stringify(details).includes("INTERNAL MEMO"));
    await db.prepare("UPDATE seat_occupancy SET entered_at = ? WHERE id = 'seat'").bind(now - 48 * 60 * 60 * 1000).run();
    assert.equal((await (await call("/api/guardian/children?studentId=child1", undefined, parent)).json()).seat, null);
    await db.prepare("UPDATE seat_occupancy SET entered_at = ?, status = 'absent' WHERE id = 'seat'").bind(now).run();
    assert.deepEqual((await (await call("/api/guardian/children?studentId=child1", undefined, parent)).json()).seat, { status: "absent", enteredAt: null });

    const pending = await invite(owner, "child1");
    response = await call("/api/guardian/manage?studentId=child1", undefined, owner);
    const managed = await response.json();
    assert.equal(managed.links.length, 2);
    assert.equal(managed.invitations.length, 1);
    assert.ok(!JSON.stringify(managed).includes(pending));
    assert.equal((await call("/api/guardian/manage", { kind: "link", studentId: "child1", guardianUserId: parentId }, otherOwner, "DELETE")).status, 404);
    assert.equal((await call("/api/guardian/manage", { kind: "link", studentId: "child1", guardianUserId: parentId }, owner, "DELETE")).status, 200);
    assert.equal((await call("/api/guardian/children?studentId=child1", undefined, parent)).status, 404);
    assert.equal((await call("/api/guardian/children?studentId=child2", undefined, parent)).status, 200);
    assert.equal((await call("/api/guardian/children?studentId=child1", undefined, parent2)).status, 200);
    assert.equal((await call("/api/guardian/claim", { code: pending }, outsider)).status, 400);
    assert.equal((await call("/api/guardian/claim", { code }, parent)).status, 400);

    const cancelled = await invite(owner, "child1");
    const invitation = (await (await call("/api/guardian/manage?studentId=child1", undefined, owner)).json()).invitations[0];
    assert.equal((await call("/api/guardian/manage", { kind: "invitation", studentId: "child1", invitationId: invitation.id }, owner, "DELETE")).status, 200);
    assert.equal((await call("/api/guardian/claim", { code: cancelled }, outsider)).status, 400);
    const expired = await invite(owner, "child1");
    await db.prepare("UPDATE guardian_invitation SET expires_at = ? WHERE consumed_at IS NULL AND revoked_at IS NULL").bind(Date.now() - 1).run();
    assert.equal((await call("/api/guardian/claim", { code: expired }, outsider)).status, 400);

    const raceCode = await invite(owner, "child1");
    const raced = await Promise.all([call("/api/guardian/claim", { code: raceCode }, parent), call("/api/guardian/claim", { code: raceCode }, outsider)]);
    assert.deepEqual(raced.map((r) => r.status).sort(), [200, 400]);
    assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM guardian_student WHERE organization_id = ? AND student_id = 'child1'").bind(org).first()).n, 2);

    const limited = await signup("limited@example.test");
    for (let i = 0; i < 10; i++) assert.equal((await call("/api/guardian/claim", { code: "invalid" }, limited)).status, 400);
    assert.equal((await call("/api/guardian/claim", { code: "invalid" }, limited)).status, 429);
    await db.prepare("UPDATE guardian_claim_limit SET window_start = ? WHERE user_id = (SELECT id FROM user WHERE email = ?)").bind(Date.now() - 600001, "limited@example.test").run();
    assert.equal((await call("/api/guardian/claim", { code: "invalid" }, limited)).status, 400);
  } finally {
    await mf.dispose();
  }
});
