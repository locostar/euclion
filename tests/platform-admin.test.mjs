import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

test("platform administration is restricted, auditable and academy-scoped", async () => {
  const bundle = await build({
    entryPoints: ["tests/platform-test-worker.ts"], bundle: true, format: "esm", platform: "browser",
    external: ["node:*"], conditions: ["workerd", "worker", "browser"], target: "es2022", write: false, tsconfig: "tsconfig.json",
    plugins: [{ name: "test-context", setup(builder) {
      builder.onResolve({ filter: /^@opennextjs\/cloudflare$/ }, () => ({ path: new URL("./academy-test-context.ts", import.meta.url).pathname }));
    } }],
  });
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true, script: bundle.outputFiles[0].text, compatibilityDate: "2026-11-17", compatibilityFlags: ["nodejs_compat"],
    d1Databases: ["DB"], bindings: { BETTER_AUTH_URL: "https://example.test", BETTER_AUTH_SECRET: "a-test-secret-at-least-32-bytes-long" },
  }));
  try {
    const db = await mf.getD1Database("DB");
    for (const migration of ["0000_worthless_menace.sql", "0001_complete_toxin.sql", "0002_ambitious_nicolaos.sql", "0003_youthful_taskmaster.sql", "0004_happy_silver_samurai.sql", "0005_lazy_felicia_hardy.sql", "0013_academy_join_codes.sql", "0014_sales_dashboard.sql", "0017_guardian_portal.sql", "0018_platform_admin.sql"]) {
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
    let ip = 10;
    async function signup(email) {
      const response = await call("/api/auth/sign-up/email", { name: email, email, password: "test-password-1234" }, null, "POST", "https://example.test", `192.0.2.${ip++}`);
      assert.equal(response.status, 200, await response.clone().text());
      const cookie = response.headers.get("set-cookie")?.split(";")[0];
      assert.ok(cookie);
      return cookie;
    }
    const admin = await signup("operator@example.test");
    const owner = await signup("owner@example.test");
    const otherOwner = await signup("other@example.test");
    const otherGuardian = await signup("guardian@example.test");
    const ownerId = (await db.prepare("SELECT id FROM user WHERE email = ?").bind("owner@example.test").first()).id;
    const adminId = (await db.prepare("SELECT id FROM user WHERE email = ?").bind("operator@example.test").first()).id;
    const guardianId = (await db.prepare("SELECT id FROM user WHERE email = ?").bind("guardian@example.test").first()).id;
    let response = await call("/api/academy", { name: "Example Academy" }, owner);
    assert.equal(response.status, 201, await response.clone().text());
    const org = (await response.json()).id;
    response = await call("/api/academy", { name: "Other Academy" }, otherOwner);
    assert.equal(response.status, 201, await response.clone().text());
    const otherOrg = (await response.json()).id;
    await db.prepare("INSERT INTO member (id, organization_id, user_id, role, created_at) VALUES ('admin-member', ?, ?, 'owner', ?)").bind(org, adminId, Date.now()).run();
    await db.prepare("UPDATE session SET active_organization_id = ? WHERE user_id = ?").bind(org, adminId).run();
    await db.prepare("INSERT INTO students (id, organization_id, name, enrolled_on, status) VALUES ('student', ?, 'Example student', '2026-01-01', 'active')").bind(org).run();
    await db.prepare("INSERT INTO guardian_student (organization_id, student_id, guardian_user_id, linked_at) VALUES (?, 'student', ?, ?), (?, 'student', ?, ?)")
      .bind(org, ownerId, Date.now(), org, guardianId, Date.now()).run();
    assert.equal((await call("/api/platform")).status, 401);
    for (const path of ["/api/platform", `/api/platform/academy?id=${org}`, "/api/platform/content", "/api/platform/audit"]) {
      assert.equal((await call(path, undefined, owner)).status, 403);
    }
    assert.equal((await call("/api/platform/member", { organizationId: org, userId: ownerId, action: "suspend" }, owner, "PATCH")).status, 403);
    assert.equal((await call("/api/platform/member", { organizationId: org, userId: ownerId, action: "suspend" }, admin, "PATCH", "https://evil.test")).status, 403);
    response = await call("/api/platform", undefined, admin);
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const overview = await response.json();
    assert.equal(overview.summary.academies, 2);
    assert.equal(overview.summary.guardians, 2);
    assert.equal(overview.total, 2);
    assert.equal((await call("/api/platform/academy?id=missing", undefined, admin)).status, 404);
    let detail = await (await call(`/api/platform/academy?id=${org}`, undefined, admin)).json();
    assert.equal(detail.members.length, 2);
    assert.equal(detail.links.length, 2);
    assert.equal((await call("/api/platform/member", { organizationId: org, userId: adminId, action: "suspend" }, admin, "PATCH")).status, 400);

    const badSubscription = { organizationId: org, plan: "trial", status: "active", startsOn: "2026-02-31", endsOn: "2026-03-01" };
    assert.equal((await call("/api/platform/subscription", badSubscription, admin, "PUT")).status, 400);
    const subscription = { organizationId: org, plan: "trial", status: "trial", startsOn: "2026-01-01", endsOn: "2026-02-01" };
    response = await call("/api/platform/subscription", subscription, admin, "PUT");
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal((await call("/api/platform/subscription", { ...subscription, organizationId: "missing" }, admin, "PUT")).status, 404);
    detail = await (await call(`/api/platform/academy?id=${org}`, undefined, admin)).json();
    assert.equal(detail.academy.plan, "trial");
    assert.equal(detail.academy.status, "trial");

    let site = await (await call("/api/platform/content", undefined, admin)).json();
    const content = { introHeadline: "첫 줄", introSubheadline: "둘째 줄", introDescription: "새 설명", monthlyPrice: 12000, yearlyPrice: 110000, updatedAt: site.updated_at };
    response = await call("/api/platform/content", content, admin, "PUT");
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal((await call("/api/platform/content", content, admin, "PUT")).status, 409);
    site = await (await call("/api/platform/content", undefined, admin)).json();
    assert.equal(site.intro_headline, "첫 줄");
    assert.equal(site.monthly_price, 12000);

    response = await call("/api/platform/member", { organizationId: org, userId: ownerId, action: "suspend" }, admin, "PATCH");
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal((await call("/api/owner-summary", undefined, owner)).status, 409);
    assert.equal((await call("/api/guardian/children?studentId=student", undefined, owner)).status, 200);
    assert.equal((await (await call("/api/academy", undefined, owner)).json()).hasSuspendedAcademy, true);
    assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM member WHERE organization_id = ? AND user_id = ?").bind(org, ownerId).first()).n, 0);
    await assert.rejects(db.prepare("INSERT INTO member (id, organization_id, user_id, role, created_at) VALUES ('bypass', ?, ?, 'member', ?)").bind(org, ownerId, Date.now()).run());
    const code = (await (await call("/api/academy/join-code", {}, admin)).json()).code;
    const academyNumber = (await db.prepare("SELECT printf('%s-%06d', issued_month, sequence) AS number FROM academy_number WHERE organization_id = ?").bind(org).first()).number;
    assert.equal((await call("/api/academy/join", { academyNumber, code }, owner)).status, 403);
    assert.equal((await db.prepare("SELECT consumed_at FROM academy_join_code WHERE organization_id = ?").bind(org).first()).consumed_at, null);
    await db.prepare("UPDATE user SET email_verified = 1 WHERE id = ?").bind(ownerId).run();
    await db.prepare("INSERT INTO invitation (id, organization_id, email, role, status, expires_at, created_at, inviter_id) VALUES ('invite', ?, 'owner@example.test', 'member', 'pending', ?, ?, ?)")
      .bind(org, Date.now() + 100000, Date.now(), adminId).run();
    response = await call("/api/auth/organization/accept-invitation", { invitationId: "invite" }, owner);
    assert.equal(response.status, 403, await response.clone().text());
    assert.equal((await db.prepare("SELECT status FROM invitation WHERE id = 'invite'").first()).status, "pending");
    assert.equal((await call(`/api/auth/organization/get-full-organization?organizationId=${org}`, undefined, owner)).status !== 200, true);
    assert.equal((await call("/api/owner-summary", undefined, otherOwner)).status, 200);

    await db.prepare("INSERT INTO member (id, organization_id, user_id, role, created_at) VALUES ('othermember', ?, ?, 'member', ?)").bind(otherOrg, ownerId, Date.now()).run();
    assert.equal((await call("/api/platform/member", { organizationId: org, userId: ownerId, action: "restore" }, admin, "PATCH")).status, 409);
    assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM platform_member_suspension WHERE organization_id = ? AND user_id = ?").bind(org, ownerId).first()).n, 1);
    await db.prepare("DELETE FROM member WHERE id = 'othermember'").run();
    response = await call("/api/platform/member", { organizationId: org, userId: ownerId, action: "restore" }, admin, "PATCH");
    assert.equal(response.status, 200, await response.clone().text());
    response = await call("/api/academy", undefined, owner);
    assert.equal((await response.json()).academy.id, org);
    assert.equal((await call("/api/owner-summary", undefined, owner)).status, 200);

    await db.prepare("INSERT INTO guardian_invitation (id, organization_id, student_id, code_hash, created_at, expires_at) VALUES ('pending', ?, 'student', 'hash', ?, ?)")
      .bind(org, Date.now(), Date.now() + 100000).run();
    response = await call("/api/platform/link", { organizationId: org, studentId: "student", guardianUserId: guardianId }, admin, "DELETE");
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal((await call("/api/guardian/children?studentId=student", undefined, otherGuardian)).status, 404);
    assert.equal((await call("/api/guardian/children?studentId=student", undefined, owner)).status, 200);
    assert.ok((await db.prepare("SELECT revoked_at FROM guardian_invitation WHERE id = 'pending'").first()).revoked_at);
    assert.equal((await call("/api/platform/link", { organizationId: org, studentId: "student", guardianUserId: guardianId }, admin, "DELETE")).status, 404);
    const audit = await (await call("/api/platform/audit", undefined, admin)).json();
    assert.deepEqual(new Set(audit.entries.map((entry) => entry.action)), new Set(["subscription_updated", "site_content_updated", "member_suspended", "member_restored", "guardian_unlinked"]));
    assert.equal(audit.total, 5);
  } finally { await mf.dispose(); }
});
