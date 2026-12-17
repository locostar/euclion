import { z } from "zod";
import { apiError, apiJson } from "@/lib/api-context";
import { getPlatformContext } from "@/lib/platform-context";
import { isDate, parseJson } from "@/lib/request-validation";

const input = z.object({
  organizationId: z.string().min(1).max(80),
  plan: z.enum(["trial", "monthly", "yearly"]),
  status: z.enum(["trial", "active", "expired", "canceled"]),
  startsOn: z.string().length(10),
  endsOn: z.string().length(10),
});

export async function PUT(request: Request) {
  const result = await getPlatformContext(request, true);
  if ("response" in result) return result.response;
  const parsed = await parseJson(request, input);
  if ("response" in parsed) return parsed.response;
  const { organizationId, plan, status, startsOn, endsOn } = parsed.data;
  if (!isDate(startsOn) || !isDate(endsOn) || startsOn > endsOn || (plan === "trial" ? status === "active" : status === "trial")) {
    return apiError(400, "INVALID_SUBSCRIPTION", "요금제, 상태와 시작·종료일을 확인해 주세요.");
  }
  const { env, userId } = result.context;
  const now = Date.now();
  const results = await env.DB.batch([
    env.DB.prepare(`INSERT INTO platform_subscription (organization_id, plan, status, starts_on, ends_on, updated_at, updated_by)
      SELECT id, ?, ?, ?, ?, ?, ? FROM organization WHERE id = ?
      ON CONFLICT(organization_id) DO UPDATE SET plan = excluded.plan, status = excluded.status,
        starts_on = excluded.starts_on, ends_on = excluded.ends_on, updated_at = excluded.updated_at, updated_by = excluded.updated_by`)
      .bind(plan, status, startsOn, endsOn, now, userId, organizationId),
    env.DB.prepare(`INSERT INTO platform_audit (id, actor_id, action, organization_id, created_at)
      SELECT ?, ?, 'subscription_updated', ?, ? WHERE changes() = 1`).bind(crypto.randomUUID(), userId, organizationId, now),
  ]);
  if (!results[0].meta.changes) return apiError(404, "ACADEMY_NOT_FOUND", "학원을 찾을 수 없습니다.");
  return apiJson({ updated: true });
}
