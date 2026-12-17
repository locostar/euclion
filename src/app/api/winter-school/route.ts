import { z } from "zod";
import { apiError, apiJson, getAcademyContext } from "@/lib/api-context";
import { isSameOrigin } from "@/lib/academy-join";
import { parseJson } from "@/lib/request-validation";
import { analysisGrades } from "@/lib/student-analysis";

const yearSchema = z.number().int().min(1900).max(2100);
const inputSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("season"), year: yearSchema }),
  z.object({
    kind: z.literal("participant"),
    year: yearSchema,
    studentId: z.string().min(1).max(80),
    grade: z.enum(analysisGrades),
    school: z.string().trim().min(1).max(120),
  }),
]);
const deleteSchema = z.object({
  year: yearSchema,
  studentId: z.string().min(1).max(80),
});

async function ownerContext(request: Request, mutation = false) {
  const result = await getAcademyContext(request);
  if ("response" in result) return result;
  if (result.context.role !== "owner") {
    return { response: apiError(403, "OWNER_REQUIRED", "원장 계정만 이용할 수 있습니다.") };
  }
  if (mutation && !isSameOrigin(request, result.context.env.BETTER_AUTH_URL)) {
    return { response: apiError(403, "INVALID_ORIGIN", "요청 출처를 확인할 수 없습니다.") };
  }
  return result;
}

export async function GET(request: Request) {
  const result = await ownerContext(request);
  if ("response" in result) return result.response;
  const { env, organizationId } = result.context;
  const [seasons, participants, students] = await env.DB.batch([
    env.DB.prepare("SELECT start_year FROM winter_school_seasons WHERE organization_id = ? ORDER BY start_year DESC").bind(organizationId),
    env.DB.prepare(`SELECT p.start_year, p.student_id, s.name, p.grade, p.school
      FROM winter_school_participants p JOIN students s ON s.id = p.student_id AND s.organization_id = p.organization_id
      WHERE p.organization_id = ? ORDER BY p.start_year DESC, s.name, s.id`).bind(organizationId),
    env.DB.prepare("SELECT id, name, grade, school, graduated_school, status FROM students WHERE organization_id = ? ORDER BY name, id").bind(organizationId),
  ]);
  return apiJson({ seasons: seasons.results, participants: participants.results, students: students.results });
}

export async function POST(request: Request) {
  const result = await ownerContext(request, true);
  if ("response" in result) return result.response;
  const parsed = await parseJson(request, inputSchema);
  if ("response" in parsed) return parsed.response;
  const { env, organizationId } = result.context;
  const data = parsed.data;
  if (data.kind === "season") {
    const saved = await env.DB.prepare("INSERT INTO winter_school_seasons (organization_id, start_year) VALUES (?, ?) ON CONFLICT DO NOTHING")
      .bind(organizationId, data.year).run();
    if (!saved.meta.changes) return apiError(409, "SEASON_EXISTS", "이미 등록된 시즌입니다.");
  } else {
    const [season, student] = await env.DB.batch([
      env.DB.prepare("SELECT 1 FROM winter_school_seasons WHERE organization_id = ? AND start_year = ?").bind(organizationId, data.year),
      env.DB.prepare("SELECT 1 FROM students WHERE organization_id = ? AND id = ?").bind(organizationId, data.studentId),
    ]);
    if (!season.results.length) return apiError(404, "SEASON_NOT_FOUND", "시즌을 찾을 수 없습니다.");
    if (!student.results.length) return apiError(404, "STUDENT_NOT_FOUND", "학생을 찾을 수 없습니다.");
    await env.DB.prepare(`INSERT INTO winter_school_participants (organization_id, start_year, student_id, grade, school)
      VALUES (?, ?, ?, ?, ?) ON CONFLICT (organization_id, start_year, student_id)
      DO UPDATE SET grade = excluded.grade, school = excluded.school`)
      .bind(organizationId, data.year, data.studentId, data.grade, data.school).run();
  }
  return apiJson({ saved: true }, { status: 201 });
}

export async function DELETE(request: Request) {
  const result = await ownerContext(request, true);
  if ("response" in result) return result.response;
  const parsed = await parseJson(request, deleteSchema);
  if ("response" in parsed) return parsed.response;
  const deleted = await result.context.env.DB.prepare(
    "DELETE FROM winter_school_participants WHERE organization_id = ? AND start_year = ? AND student_id = ?",
  ).bind(result.context.organizationId, parsed.data.year, parsed.data.studentId).run();
  if (!deleted.meta.changes) return apiError(404, "PARTICIPANT_NOT_FOUND", "참여 기록을 찾을 수 없습니다.");
  return apiJson({ deleted: true });
}
