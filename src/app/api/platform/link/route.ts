import { z } from "zod";
import { apiError, apiJson } from "@/lib/api-context";
import { getPlatformContext } from "@/lib/platform-context";
import { parseJson } from "@/lib/request-validation";

const input = z.object({
  organizationId: z.string().min(1).max(80),
  studentId: z.string().min(1).max(80),
  guardianUserId: z.string().min(1).max(80),
});

export async function DELETE(request: Request) {
  const result = await getPlatformContext(request, true);
  if ("response" in result) return result.response;
  const parsed = await parseJson(request, input);
  if ("response" in parsed) return parsed.response;
  const { organizationId, studentId, guardianUserId } = parsed.data;
  const { env, userId } = result.context;
  const now = Date.now();
  const results = await env.DB.batch([
    env.DB.prepare(`UPDATE guardian_invitation SET revoked_at = ?
      WHERE organization_id = ? AND student_id = ? AND consumed_at IS NULL AND revoked_at IS NULL
      AND EXISTS (SELECT 1 FROM guardian_student WHERE organization_id = ? AND student_id = ? AND guardian_user_id = ?)`)
      .bind(now, organizationId, studentId, organizationId, studentId, guardianUserId),
    env.DB.prepare("DELETE FROM guardian_student WHERE organization_id = ? AND student_id = ? AND guardian_user_id = ?")
      .bind(organizationId, studentId, guardianUserId),
    env.DB.prepare(`INSERT INTO platform_audit (id, actor_id, action, organization_id, target_id, created_at)
      SELECT ?, ?, 'guardian_unlinked', ?, ?, ? WHERE changes() = 1`).bind(crypto.randomUUID(), userId, organizationId, guardianUserId, now),
  ]);
  if (!results[1].meta.changes) return apiError(404, "LINK_NOT_FOUND", "보호자 연결을 찾을 수 없습니다.");
  return apiJson({ deleted: true });
}
