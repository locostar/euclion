import { z } from "zod";
import { apiError, apiJson } from "@/lib/api-context";
import { getPlatformContext } from "@/lib/platform-context";
import { parseJson } from "@/lib/request-validation";

const input = z.object({
  organizationId: z.string().min(1).max(80),
  userId: z.string().min(1).max(80),
  action: z.enum(["suspend", "restore"]),
});

export async function PATCH(request: Request) {
  const result = await getPlatformContext(request, true);
  if ("response" in result) return result.response;
  const parsed = await parseJson(request, input);
  if ("response" in parsed) return parsed.response;
  const { organizationId, userId, action } = parsed.data;
  const { env, userId: actor } = result.context;
  if (userId === actor) return apiError(400, "CANNOT_SUSPEND_SELF", "서비스 관리자 본인의 학원 권한은 변경할 수 없습니다.");
  const now = Date.now();
  if (action === "suspend") {
    const inserted = await env.DB.prepare(`INSERT INTO platform_member_suspension
      (organization_id, user_id, member_id, role, member_created_at, suspended_at, suspended_by)
      SELECT organization_id, user_id, id, role, created_at, ?, ? FROM member
      WHERE organization_id = ? AND user_id = ?
      ON CONFLICT(organization_id, user_id) DO NOTHING`)
      .bind(now, actor, organizationId, userId).run();
    if (!inserted.meta.changes) return apiError(404, "MEMBER_NOT_FOUND", "정지할 학원 구성원을 찾을 수 없습니다.");
  } else {
    const suspension = await env.DB.prepare(`SELECT member_id, role, member_created_at FROM platform_member_suspension
      WHERE organization_id = ? AND user_id = ?`).bind(organizationId, userId)
      .first<{ member_id: string; role: string; member_created_at: number }>();
    if (!suspension) return apiError(404, "SUSPENSION_NOT_FOUND", "복구할 학원 권한을 찾을 수 없습니다.");
    const results = await env.DB.batch([
      env.DB.prepare(`DELETE FROM platform_member_suspension WHERE organization_id = ? AND user_id = ?
        AND NOT EXISTS (SELECT 1 FROM member WHERE user_id = ?)`).bind(organizationId, userId, userId),
      env.DB.prepare(`INSERT INTO member (id, organization_id, user_id, role, created_at)
        SELECT ?, ?, ?, ?, ? WHERE changes() = 1`).bind(suspension.member_id, organizationId, userId, suspension.role, suspension.member_created_at),
      env.DB.prepare(`INSERT INTO platform_audit (id, actor_id, action, organization_id, target_id, created_at)
        SELECT ?, ?, 'member_restored', ?, ?, ? WHERE changes() = 1`).bind(crypto.randomUUID(), actor, organizationId, userId, now),
    ]);
    if (!results[0].meta.changes) return apiError(409, "MEMBERSHIP_CONFLICT", "이미 다른 학원에 소속되어 있어 복구할 수 없습니다. 소속 상태를 먼저 확인해 주세요.");
  }
  return apiJson({ updated: true });
}
