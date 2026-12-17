import { z } from "zod";
import { apiError, apiJson } from "@/lib/api-context";
import { getPlatformContext } from "@/lib/platform-context";

const pageSchema = z.coerce.number().int().min(1).max(100000);
const pageSize = 25;

export async function GET(request: Request) {
  const result = await getPlatformContext(request);
  if ("response" in result) return result.response;
  const url = new URL(request.url);
  const page = pageSchema.safeParse(url.searchParams.get("page") ?? "1");
  const search = (url.searchParams.get("search") ?? "").trim();
  if (!page.success || search.length > 100) return apiError(400, "INVALID_QUERY", "검색 조건을 확인해 주세요.");
  const { env } = result.context;
  const term = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  const [summary, total, academies] = await env.DB.batch([
    env.DB.prepare(`SELECT
      (SELECT COUNT(*) FROM organization) AS academies,
      (SELECT COUNT(*) FROM member WHERE role = 'owner') AS owners,
      (SELECT COUNT(DISTINCT guardian_user_id) FROM guardian_student) AS guardians,
      (SELECT COUNT(*) FROM platform_subscription WHERE status = 'trial') AS trials,
      (SELECT COUNT(*) FROM platform_subscription WHERE status = 'active') AS active_subscriptions`),
    env.DB.prepare("SELECT COUNT(*) AS count FROM organization WHERE name LIKE ? ESCAPE '\\'").bind(term),
    env.DB.prepare(`SELECT o.id, o.name, o.created_at, p.plan, p.status, p.starts_on, p.ends_on,
      (SELECT COUNT(*) FROM member m WHERE m.organization_id = o.id) AS members,
      (SELECT COUNT(*) FROM guardian_student g WHERE g.organization_id = o.id) AS guardian_links
      FROM organization o LEFT JOIN platform_subscription p ON p.organization_id = o.id
      WHERE o.name LIKE ? ESCAPE '\\' ORDER BY o.created_at DESC, o.id
      LIMIT ? OFFSET ?`).bind(term, pageSize, (page.data - 1) * pageSize),
  ]);
  const count = total.results[0] as { count: number } | undefined;
  if (!count || !summary.results[0]) throw new Error("운영 현황을 집계하지 못했습니다.");
  return apiJson({ summary: summary.results[0], total: count.count, page: page.data, pageSize, academies: academies.results });
}
