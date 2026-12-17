import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

test("owner summary uses Korean day and month boundaries", async () => {
  const bundle = await build({ entryPoints: ["src/lib/date-utils.ts"], bundle: true, format: "esm", write: false });
  const { getKoreaTimeBounds } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`);
  const before = getKoreaTimeBounds(Date.parse("2026-02-28T14:59:59Z"));
  const after = getKoreaTimeBounds(Date.parse("2026-02-28T15:00:00Z"));
  assert.equal(before.period, "2026-02");
  assert.equal(before.dayStart, Date.parse("2026-02-27T15:00:00Z"));
  assert.equal(before.nextMonthStart, Date.parse("2026-02-28T15:00:00Z"));
  assert.equal(after.period, "2026-03");
  assert.equal(after.dayStart, Date.parse("2026-02-28T15:00:00Z"));
  assert.equal(after.monthStart, Date.parse("2026-02-28T15:00:00Z"));
  assert.equal(after.nextMonthStart, Date.parse("2026-03-31T15:00:00Z"));
});

test("owner summary isolates academies, restricts access and calculates current figures", async () => {
  const bundle = await build({
    entryPoints: ["tests/academy-test-worker.ts"],
    bundle: true,
    format: "esm",
    platform: "browser",
    external: ["node:*"],
    conditions: ["workerd", "worker", "browser"],
    target: "es2022",
    write: false,
    tsconfig: "tsconfig.json",
    plugins: [{
      name: "test-context",
      setup(builder) {
        builder.onResolve({ filter: /^@opennextjs\/cloudflare$/ }, () => ({
          path: new URL("./academy-test-context.ts", import.meta.url).pathname,
        }));
      },
    }],
  });
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: bundle.outputFiles[0].text,
    compatibilityDate: "2026-11-17",
    compatibilityFlags: ["nodejs_compat"],
    d1Databases: ["DB"],
    bindings: {
      BETTER_AUTH_URL: "https://example.test",
      BETTER_AUTH_SECRET: "a-test-secret-at-least-32-bytes-long",
    },
  }));
  try {
    const db = await mf.getD1Database("DB");
    for (const migration of ["0000_worthless_menace.sql", "0001_complete_toxin.sql", "0002_ambitious_nicolaos.sql", "0003_youthful_taskmaster.sql", "0004_happy_silver_samurai.sql", "0005_lazy_felicia_hardy.sql", "0013_academy_join_codes.sql"]) {
      const sql = await readFile(new URL(`../migrations/${migration}`, import.meta.url), "utf8");
      await db.batch(sql.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean).map((s) => db.prepare(s)));
    }

    async function call(path, body, cookie, ip = "192.0.2.1") {
      return mf.dispatchFetch(`https://example.test${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          origin: "https://example.test",
          "content-type": "application/json",
          "cf-connecting-ip": ip,
          ...(cookie ? { cookie } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    }
    async function signup(email, ip) {
      const response = await call("/api/auth/sign-up/email", { name: email, email, password: "test-password-1234" }, null, ip);
      assert.equal(response.status, 200, await response.clone().text());
      const cookie = response.headers.get("set-cookie")?.split(";")[0];
      assert.ok(cookie);
      return cookie;
    }

    assert.equal((await call("/api/owner-summary")).status, 401);
    const owner = await signup("owner@example.test", "192.0.2.1");
    let response = await call("/api/academy", { name: "First Academy" }, owner);
    assert.equal(response.status, 201, await response.clone().text());
    const academy = await response.json();
    const member = await signup("member@example.test", "192.0.2.2");
    const memberUser = await db.prepare("SELECT id FROM user WHERE email = ?").bind("member@example.test").first();
    await db.prepare("INSERT INTO member (id, organization_id, user_id, role, created_at) VALUES (?, ?, ?, 'member', ?)")
      .bind("member", academy.id, memberUser.id, Date.now()).run();
    await db.prepare("UPDATE session SET active_organization_id = ? WHERE user_id = ?").bind(academy.id, memberUser.id).run();
    assert.equal((await call("/api/owner-summary", undefined, member, "192.0.2.2")).status, 403);
    await db.prepare("UPDATE member SET role = 'admin' WHERE id = 'member'").run();
    assert.equal((await call("/api/owner-summary", undefined, member, "192.0.2.2")).status, 403);

    const otherOwner = await signup("other@example.test", "192.0.2.3");
    response = await call("/api/academy", { name: "Other Academy" }, otherOwner, "192.0.2.3");
    assert.equal(response.status, 201);
    const otherAcademy = await response.json();

    for (const [id, org, status] of [
      ["present", academy.id, "active"], ["old", academy.id, "active"],
      ["exited", academy.id, "active"], ["withdrawn", academy.id, "withdrawn"],
      ["other", otherAcademy.id, "active"],
    ]) {
      await db.prepare("INSERT INTO students (id, organization_id, name, enrolled_on, status) VALUES (?, ?, ?, '2026-01-01', ?)")
        .bind(id, org, id, status).run();
    }
    const now = Date.now();
    for (const [id, studentId, status, enteredAt, isDemo] of [
      ["seat1", "present", "present", now, 0],
      ["seat2", "old", "present", now - 48 * 60 * 60 * 1000, 0],
      ["seat3", "exited", "exited", now, 0],
      ["seat4", null, "present", now, 1],
    ]) {
      await db.prepare("INSERT INTO seat_occupancy (id, organization_id, room_number, seat_number, student_id, student_name, status, entered_at, is_demo) VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?)")
        .bind(id, academy.id, Number(id.slice(-1)), studentId, id, status, enteredAt, isDemo).run();
    }
    const korea = new Date(now + 9 * 60 * 60 * 1000);
    const period = korea.toISOString().slice(0, 7);
    const previous = new Date(Date.UTC(korea.getUTCFullYear(), korea.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
    for (const [id, student, chargePeriod, amount, status, paidAt] of [
      ["current-unpaid", "present", period, 100000, "unpaid", null],
      ["current-paid", "old", period, 50000, "paid", now],
      ["previous-paid", "present", previous, 30000, "paid", now],
      ["previous-unpaid", "exited", previous, 40000, "unpaid", null],
      ["other-charge", "other", period, 999999, "unpaid", null],
    ]) {
      const org = student === "other" ? otherAcademy.id : academy.id;
      await db.prepare("INSERT INTO tuition_charges (id, organization_id, student_id, billing_period, amount, due_date, status, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, org, student, chargePeriod, amount, `${chargePeriod}-10`, status, paidAt).run();
    }

    response = await call("/api/owner-summary", undefined, owner);
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const result = await response.json();
    assert.deepEqual({ ...result, updatedAt: 0 }, {
      period, updatedAt: 0, students: 3, totalSeats: 64, emptySeats: 60,
      demoSeats: 1, present: 1, billed: 150000, unpaid: 100000, received: 80000,
    });
    response = await call("/api/owner-summary", undefined, otherOwner, "192.0.2.3");
    const other = await response.json();
    assert.equal(other.students, 1);
    assert.equal(other.emptySeats, 64);
    assert.equal(other.billed, 999999);
    assert.equal(other.received, 0);
  } finally {
    await mf.dispose();
  }
});
