import { createAuth } from "../src/lib/auth";
import { POST as join } from "../src/app/api/academy/join/route";
import { POST as generate } from "../src/app/api/academy/join-code/route";
import { GET as getAcademy, POST as createAcademy } from "../src/app/api/academy/route";
import { setTestEnv } from "./academy-test-context";
import { GET as getBilling, PATCH as patchBilling } from "../src/app/api/billing/route";
import { GET as getSales } from "../src/app/api/sales/route";
import { GET as getLayout, PUT as putLayout } from "../src/app/api/dashboard-layout/route";
import { GET as getStudentAnalysis, PUT as putStudentAnalysis, POST as postAdmission, DELETE as deleteAdmission } from "../src/app/api/student-analysis/route";
import { GET as getOwnerSummary } from "../src/app/api/owner-summary/route";
import { GET as getOwnerAnalysis } from "../src/app/api/owner-analysis/route";
import { GET as getWinterSchool, POST as postWinterSchool, DELETE as deleteWinterSchool } from "../src/app/api/winter-school/route";
import { GET as getGuardians, POST as createGuardianInvitation, DELETE as deleteGuardian } from "../src/app/api/guardian/manage/route";
import { POST as claimGuardianInvitation } from "../src/app/api/guardian/claim/route";
import { GET as getGuardianChildren } from "../src/app/api/guardian/children/route";

const academyTestWorker = {
  async fetch(request: Request, env: CloudflareEnv) {
    setTestEnv(env);
    const path = new URL(request.url).pathname;
    if (path === "/api/academy/join") return join(request);
    if (path === "/api/academy/join-code") return generate(request);
    if (path === "/api/academy") return request.method === "POST" ? createAcademy(request) : getAcademy(request);
    if (path === "/api/owner-summary") return getOwnerSummary(request);
    if (path === "/api/owner-analysis") return getOwnerAnalysis(request);
    if (path === "/api/guardian/manage") {
      if (request.method === "POST") return createGuardianInvitation(request);
      if (request.method === "DELETE") return deleteGuardian(request);
      return getGuardians(request);
    }
    if (path === "/api/guardian/claim") return claimGuardianInvitation(request);
    if (path === "/api/guardian/children") return getGuardianChildren(request);
    if (path === "/api/winter-school") {
      if (request.method === "POST") return postWinterSchool(request);
      if (request.method === "DELETE") return deleteWinterSchool(request);
      return getWinterSchool(request);
    }
    if (path === "/api/billing") return request.method === "PATCH" ? patchBilling(request) : getBilling(request);
    if (path === "/api/sales") return getSales(request);
    if (path === "/api/dashboard-layout") return request.method === "PUT" ? putLayout(request) : getLayout(request);
    if (path === "/api/student-analysis") {
      if (request.method === "PUT") return putStudentAnalysis(request);
      if (request.method === "POST") return postAdmission(request);
      if (request.method === "DELETE") return deleteAdmission(request);
      return getStudentAnalysis(request);
    }
    return createAuth(env).handler(request);
  },
};

export default academyTestWorker;
