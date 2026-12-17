import { createAuth } from "../src/lib/auth";
import { setTestEnv } from "./academy-test-context";
import { GET as overview } from "../src/app/api/platform/route";
import { GET as academy } from "../src/app/api/platform/academy/route";
import { PUT as subscription } from "../src/app/api/platform/subscription/route";
import { PATCH as member } from "../src/app/api/platform/member/route";
import { DELETE as link } from "../src/app/api/platform/link/route";
import { GET as content, PUT as updateContent } from "../src/app/api/platform/content/route";
import { GET as audit } from "../src/app/api/platform/audit/route";
import { GET as getAcademy, POST as createAcademy } from "../src/app/api/academy/route";
import { POST as join } from "../src/app/api/academy/join/route";
import { POST as joinCode } from "../src/app/api/academy/join-code/route";
import { GET as children } from "../src/app/api/guardian/children/route";
import { GET as ownerSummary } from "../src/app/api/owner-summary/route";

const platformTestWorker = {
  async fetch(request: Request, env: CloudflareEnv) {
    const admin = await env.DB.prepare("SELECT id FROM user WHERE email = ?").bind("operator@example.test").first<{ id: string }>();
    const testEnv = { ...env, PLATFORM_ADMIN_USER_ID: admin?.id };
    setTestEnv(testEnv);
    const path = new URL(request.url).pathname;
    if (path === "/api/platform") return overview(request);
    if (path === "/api/platform/academy") return academy(request);
    if (path === "/api/platform/subscription") return subscription(request);
    if (path === "/api/platform/member") return member(request);
    if (path === "/api/platform/link") return link(request);
    if (path === "/api/platform/content") return request.method === "PUT" ? updateContent(request) : content(request);
    if (path === "/api/platform/audit") return audit(request);
    if (path === "/api/academy") return request.method === "POST" ? createAcademy(request) : getAcademy(request);
    if (path === "/api/academy/join") return join(request);
    if (path === "/api/academy/join-code") return joinCode(request);
    if (path === "/api/guardian/children") return children(request);
    if (path === "/api/owner-summary") return ownerSummary(request);
    return createAuth(testEnv).handler(request);
  },
};

export default platformTestWorker;
