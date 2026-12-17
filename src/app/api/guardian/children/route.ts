import { getCloudflareContext } from "@opennextjs/cloudflare";
import { apiError, apiJson } from "@/lib/api-context";
import { createAuth } from "@/lib/auth";
import { isSameDateInTimeZone } from "@/lib/date-utils";

type Seat = { status: "present" | "absent" | "exited"; entered_at: number };

export async function GET(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const session = await createAuth(env).api.getSession({ headers: request.headers });
  if (!session) return apiError(401, "UNAUTHENTICATED", "로그인이 필요합니다.");
  const studentId = new URL(request.url).searchParams.get("studentId");

  if (studentId === null) {
    const children = await env.DB.prepare(`SELECT s.id, s.name, o.name AS academy_name
      FROM guardian_student g
      JOIN students s ON s.id = g.student_id AND s.organization_id = g.organization_id
      JOIN organization o ON o.id = g.organization_id
      WHERE g.guardian_user_id = ? ORDER BY o.name, s.name, s.id`)
      .bind(session.user.id).all<{ id: string; name: string; academy_name: string }>();
    return apiJson({ children: children.results });
  }
  if (!studentId || studentId.length > 80) return apiError(400, "INVALID_STUDENT", "학생을 확인해 주세요.");

  const [students, seats, charges] = await env.DB.batch([
    env.DB.prepare(`SELECT s.id, s.name, o.name AS academy_name
      FROM guardian_student g
      JOIN students s ON s.id = g.student_id AND s.organization_id = g.organization_id
      JOIN organization o ON o.id = g.organization_id
      WHERE g.guardian_user_id = ? AND s.id = ?`).bind(session.user.id, studentId),
    env.DB.prepare(`SELECT so.status, so.entered_at FROM guardian_student g
      JOIN seat_occupancy so ON so.student_id = g.student_id AND so.organization_id = g.organization_id AND so.is_demo = 0
      WHERE g.guardian_user_id = ? AND g.student_id = ?`).bind(session.user.id, studentId),
    env.DB.prepare(`SELECT tc.billing_period, tc.amount, tc.due_date, tc.status, tc.paid_at, tc.payment_method
      FROM guardian_student g
      JOIN tuition_charges tc ON tc.student_id = g.student_id AND tc.organization_id = g.organization_id
      WHERE g.guardian_user_id = ? AND g.student_id = ?
      ORDER BY tc.billing_period DESC, tc.due_date DESC`).bind(session.user.id, studentId),
  ]);
  if (!students.results.length) return apiError(404, "CHILD_NOT_FOUND", "연결된 자녀를 찾을 수 없습니다.");
  const seat = seats.results[0] as Seat | undefined;
  const todaySeat = seat && isSameDateInTimeZone(seat.entered_at, Date.now(), "Asia/Seoul") ? seat : null;
  return apiJson({
    child: students.results[0],
    seat: todaySeat ? { status: todaySeat.status, enteredAt: todaySeat.status === "absent" ? null : todaySeat.entered_at } : null,
    charges: charges.results,
  });
}
