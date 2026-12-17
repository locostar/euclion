import { apiError, apiJson, getAcademyContext } from "@/lib/api-context";
import { getKoreaTimeBounds } from "@/lib/date-utils";
import { TOTAL_SEATS } from "@/lib/seat-configuration";

type SummaryRow = {
  students: number;
  occupied: number;
  demo_seats: number;
  present: number;
  billed: number;
  unpaid: number;
  received: number;
};

export async function GET(request: Request) {
  const result = await getAcademyContext(request);
  if ("response" in result) return result.response;
  if (result.context.role !== "owner") {
    return apiError(403, "OWNER_REQUIRED", "원장 계정만 이용할 수 있습니다.");
  }

  const now = Date.now();
  const { period, dayStart, dayEnd, monthStart, nextMonthStart } = getKoreaTimeBounds(now);
  const organizationId = result.context.organizationId;

  const row = await result.context.env.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM students WHERE organization_id = ? AND status = 'active') AS students,
       (SELECT COUNT(*) FROM seat_occupancy WHERE organization_id = ?) AS occupied,
       (SELECT COUNT(*) FROM seat_occupancy WHERE organization_id = ? AND is_demo = 1) AS demo_seats,
       (SELECT COUNT(*) FROM seat_occupancy so
        JOIN students s ON s.id = so.student_id AND s.organization_id = so.organization_id
        WHERE so.organization_id = ? AND so.is_demo = 0 AND s.status = 'active'
          AND so.status = 'present' AND so.entered_at >= ? AND so.entered_at < ?) AS present,
       (SELECT COALESCE(SUM(amount), 0) FROM tuition_charges WHERE organization_id = ? AND billing_period = ?) AS billed,
       (SELECT COALESCE(SUM(amount), 0) FROM tuition_charges WHERE organization_id = ? AND billing_period = ? AND status = 'unpaid') AS unpaid,
       (SELECT COALESCE(SUM(amount), 0) FROM tuition_charges WHERE organization_id = ? AND status = 'paid' AND paid_at >= ? AND paid_at < ?) AS received`,
  ).bind(
    organizationId,
    organizationId,
    organizationId,
    organizationId, dayStart, dayEnd,
    organizationId, period,
    organizationId, period,
    organizationId, monthStart, nextMonthStart,
  ).first<SummaryRow>();

  if (!row) {
    return apiError(500, "SUMMARY_UNAVAILABLE", "학원 현황을 불러오지 못했습니다.");
  }

  return apiJson({
    period,
    updatedAt: now,
    students: row.students,
    totalSeats: TOTAL_SEATS,
    emptySeats: TOTAL_SEATS - row.occupied,
    demoSeats: row.demo_seats,
    present: row.present,
    billed: row.billed,
    unpaid: row.unpaid,
    received: row.received,
  });
}
