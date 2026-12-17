import { z } from "zod";
import { apiError, apiJson, getAcademyContext } from "@/lib/api-context";
import { isSameOrigin } from "@/lib/academy-join";
import { hashGuardianCode, newGuardianCode } from "@/lib/guardian-invitation";
import { parseJson } from "@/lib/request-validation";

const studentId = z.string().min(1).max(80);
const createSchema = z.object({ studentId });
const deleteSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("invitation"), studentId, invitationId: z.string().min(1).max(80) }),
  z.object({ kind: z.literal("link"), studentId, guardianUserId: z.string().min(1).max(80) }),
]);

async function ownerContext(request: Request, mutation = false) {
  const result = await getAcademyContext(request);
  if ("response" in result) return result;
  if (result.context.role !== "owner") return { response: apiError(403, "OWNER_REQUIRED", "원장 계정만 이용할 수 있습니다.") };
  if (mutation && !isSameOrigin(request, result.context.env.BETTER_AUTH_URL)) {
    return { response: apiError(403, "INVALID_ORIGIN", "요청 출처를 확인할 수 없습니다.") };
  }
  return result;
}

export async function GET(request: Request) {
  const result = await ownerContext(request);
  if ("response" in result) return result.response;
  const parsed = studentId.safeParse(new URL(request.url).searchParams.get("studentId"));
  if (!parsed.success) return apiError(400, "INVALID_STUDENT", "학생을 확인해 주세요.");
  const { env, organizationId } = result.context;
  const student = await env.DB.prepare("SELECT 1 FROM students WHERE organization_id = ? AND id = ?").bind(organizationId, parsed.data).first();
  if (!student) return apiError(404, "STUDENT_NOT_FOUND", "학생을 찾을 수 없습니다.");
  const [links, invitations] = await env.DB.batch([
    env.DB.prepare(`SELECT g.guardian_user_id, u.name, u.email, g.linked_at
      FROM guardian_student g JOIN user u ON u.id = g.guardian_user_id
      WHERE g.organization_id = ? AND g.student_id = ? ORDER BY g.linked_at`).bind(organizationId, parsed.data),
    env.DB.prepare(`SELECT id, created_at, expires_at FROM guardian_invitation
      WHERE organization_id = ? AND student_id = ? AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at > ?
      ORDER BY created_at DESC`).bind(organizationId, parsed.data, Date.now()),
  ]);
  return apiJson({ links: links.results, invitations: invitations.results });
}

export async function POST(request: Request) {
  const result = await ownerContext(request, true);
  if ("response" in result) return result.response;
  const parsed = await parseJson(request, createSchema);
  if ("response" in parsed) return parsed.response;
  const { env, organizationId, userId } = result.context;
  const student = await env.DB.prepare("SELECT 1 FROM students WHERE organization_id = ? AND id = ?").bind(organizationId, parsed.data.studentId).first();
  if (!student) return apiError(404, "STUDENT_NOT_FOUND", "학생을 찾을 수 없습니다.");
  const code = newGuardianCode();
  const hash = await hashGuardianCode(env.BETTER_AUTH_SECRET, code.replaceAll("-", ""));
  const now = Date.now();
  const expiresAt = now + 24 * 60 * 60 * 1000;
  await env.DB.prepare(`INSERT INTO guardian_invitation (id, organization_id, student_id, code_hash, created_by, created_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(crypto.randomUUID(), organizationId, parsed.data.studentId, hash, userId, now, expiresAt).run();
  return apiJson({ code, expiresAt }, { status: 201 });
}

export async function DELETE(request: Request) {
  const result = await ownerContext(request, true);
  if ("response" in result) return result.response;
  const parsed = await parseJson(request, deleteSchema);
  if ("response" in parsed) return parsed.response;
  const { env, organizationId } = result.context;
  const data = parsed.data;
  if (data.kind === "invitation") {
    const revoked = await env.DB.prepare(`UPDATE guardian_invitation SET revoked_at = ?
      WHERE id = ? AND organization_id = ? AND student_id = ? AND consumed_at IS NULL AND revoked_at IS NULL`)
      .bind(Date.now(), data.invitationId, organizationId, data.studentId).run();
    if (!revoked.meta.changes) return apiError(404, "INVITATION_NOT_FOUND", "취소할 초대를 찾을 수 없습니다.");
  } else {
    const results = await env.DB.batch([
      env.DB.prepare(`UPDATE guardian_invitation SET revoked_at = ?
        WHERE organization_id = ? AND student_id = ? AND consumed_at IS NULL AND revoked_at IS NULL
          AND EXISTS (SELECT 1 FROM guardian_student WHERE organization_id = ? AND student_id = ? AND guardian_user_id = ?)`)
        .bind(Date.now(), organizationId, data.studentId, organizationId, data.studentId, data.guardianUserId),
      env.DB.prepare("DELETE FROM guardian_student WHERE organization_id = ? AND student_id = ? AND guardian_user_id = ?")
        .bind(organizationId, data.studentId, data.guardianUserId),
    ]);
    if (!results[1].meta.changes) return apiError(404, "LINK_NOT_FOUND", "해제할 연결을 찾을 수 없습니다.");
  }
  return apiJson({ deleted: true });
}
