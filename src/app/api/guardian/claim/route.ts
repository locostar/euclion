import { getCloudflareContext } from "@opennextjs/cloudflare";
import { z } from "zod";
import { apiError, apiJson } from "@/lib/api-context";
import { isSameOrigin } from "@/lib/academy-join";
import { createAuth } from "@/lib/auth";
import { hashGuardianCode } from "@/lib/guardian-invitation";
import { parseJson } from "@/lib/request-validation";

const claimSchema = z.object({ code: z.string().trim().min(1).max(64) });

export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  if (!isSameOrigin(request, env.BETTER_AUTH_URL)) return apiError(403, "INVALID_ORIGIN", "요청 출처를 확인할 수 없습니다.");
  const session = await createAuth(env).api.getSession({ headers: request.headers });
  if (!session) return apiError(401, "UNAUTHENTICATED", "로그인이 필요합니다.");
  const parsed = await parseJson(request, claimSchema);
  if ("response" in parsed) return parsed.response;

  const now = Date.now();
  const allowed = await env.DB.prepare(`INSERT INTO guardian_claim_limit (user_id, window_start, attempts)
    VALUES (?, ?, 1)
    ON CONFLICT(user_id) DO UPDATE SET
      attempts = CASE WHEN window_start <= ? THEN 1 ELSE attempts + 1 END,
      window_start = CASE WHEN window_start <= ? THEN ? ELSE window_start END
    WHERE window_start <= ? OR attempts < 10
    RETURNING attempts`).bind(session.user.id, now, now - 600000, now - 600000, now, now - 600000).first<{ attempts: number }>();
  if (!allowed) return apiError(429, "TOO_MANY_ATTEMPTS", "시도가 너무 많습니다. 10분 후 다시 시도해 주세요.");

  const code = parsed.data.code.replace(/[\s-]/g, "").toUpperCase();
  const invalidMessage = "코드가 올바르지 않거나 만료되었거나 이미 연결되었습니다. 원장에게 확인해 주세요.";
  if (!/^[0-9A-F]{32}$/.test(code)) return apiError(400, "INVALID_CODE", invalidMessage);
  const hash = await hashGuardianCode(env.BETTER_AUTH_SECRET, code);
  const claimedAt = Date.now();
  const claimed = await env.DB.prepare(`UPDATE guardian_invitation
    SET consumed_at = ?, consumed_by = ?
    WHERE code_hash = ? AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at > ?
      AND NOT EXISTS (SELECT 1 FROM guardian_student g
        WHERE g.organization_id = guardian_invitation.organization_id AND g.student_id = guardian_invitation.student_id AND g.guardian_user_id = ?)
    RETURNING id`).bind(claimedAt, session.user.id, hash, claimedAt, session.user.id).first<{ id: string }>();
  if (!claimed) return apiError(400, "INVALID_CODE", invalidMessage);
  return apiJson({ linked: true });
}
