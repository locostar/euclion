import { z } from "zod";
import { apiError, apiJson } from "@/lib/api-context";
import { getPlatformContext } from "@/lib/platform-context";

const pageSchema = z.coerce.number().int().min(1).max(100000);
const pageSize = 25;

export async function GET(request: Request) {
  const result = await getPlatformContext(request);
  if ("response" in result) return result.response;
  const params = new URL(request.url).searchParams;
  const id = params.get("id") ?? "";
  const memberPage = pageSchema.safeParse(params.get("memberPage") ?? "1");
  const linkPage = pageSchema.safeParse(params.get("linkPage") ?? "1");
  if (!id || id.length > 80 || !memberPage.success || !linkPage.success) return apiError(400, "INVALID_QUERY", "학원과 페이지를 확인해 주세요.");
  const { env } = result.context;
  const [academy, members, memberTotal, links, linkTotal] = await env.DB.batch([
    env.DB.prepare(`SELECT o.id, o.name, p.plan, p.status, p.starts_on, p.ends_on, p.updated_at
      FROM organization o LEFT JOIN platform_subscription p ON p.organization_id = o.id WHERE o.id = ?`).bind(id),
    env.DB.prepare(`SELECT * FROM (
      SELECT u.id AS user_id, u.name, u.email, m.role, 0 AS suspended
      FROM member m JOIN user u ON u.id = m.user_id WHERE m.organization_id = ?
      UNION ALL
      SELECT u.id AS user_id, u.name, u.email, s.role, 1 AS suspended
      FROM platform_member_suspension s JOIN user u ON u.id = s.user_id WHERE s.organization_id = ?
      ) ORDER BY name, user_id LIMIT ? OFFSET ?`).bind(id, id, pageSize, (memberPage.data - 1) * pageSize),
    env.DB.prepare(`SELECT (SELECT COUNT(*) FROM member WHERE organization_id = ?) +
      (SELECT COUNT(*) FROM platform_member_suspension WHERE organization_id = ?) AS count`).bind(id, id),
    env.DB.prepare(`SELECT g.student_id, s.name AS student_name, g.guardian_user_id, u.name AS guardian_name, u.email AS guardian_email, g.linked_at
      FROM guardian_student g
      JOIN students s ON s.id = g.student_id AND s.organization_id = g.organization_id
      JOIN user u ON u.id = g.guardian_user_id
      WHERE g.organization_id = ? ORDER BY s.name, u.name, g.student_id, u.id LIMIT ? OFFSET ?`)
      .bind(id, pageSize, (linkPage.data - 1) * pageSize),
    env.DB.prepare("SELECT COUNT(*) AS count FROM guardian_student WHERE organization_id = ?").bind(id),
  ]);
  if (!academy.results.length) return apiError(404, "ACADEMY_NOT_FOUND", "학원을 찾을 수 없습니다.");
  const membersCount = memberTotal.results[0] as { count: number } | undefined;
  const linksCount = linkTotal.results[0] as { count: number } | undefined;
  if (!membersCount || !linksCount) throw new Error("학원 정보를 집계하지 못했습니다.");
  return apiJson({
    academy: academy.results[0], members: members.results, memberTotal: membersCount.count, memberPage: memberPage.data,
    links: links.results, linkTotal: linksCount.count, linkPage: linkPage.data, pageSize,
  });
}
