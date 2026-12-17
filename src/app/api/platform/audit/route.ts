import { z } from "zod";
import { apiError, apiJson } from "@/lib/api-context";
import { getPlatformContext } from "@/lib/platform-context";

export async function GET(request: Request) {
  const result = await getPlatformContext(request);
  if ("response" in result) return result.response;
  const page = z.coerce.number().int().min(1).max(100000).safeParse(new URL(request.url).searchParams.get("page") ?? "1");
  if (!page.success) return apiError(400, "INVALID_PAGE", "페이지를 확인해 주세요.");
  const { env } = result.context;
  const [total, entries] = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(*) AS count FROM platform_audit"),
    env.DB.prepare(`SELECT a.id, a.action, a.created_at, o.name AS academy_name,
        actor.name AS actor_name, target.name AS target_name
      FROM platform_audit a LEFT JOIN organization o ON o.id = a.organization_id
      JOIN user actor ON actor.id = a.actor_id LEFT JOIN user target ON target.id = a.target_id
      ORDER BY a.created_at DESC, a.id DESC LIMIT 25 OFFSET ?`).bind((page.data - 1) * 25),
  ]);
  const count = total.results[0] as { count: number } | undefined;
  if (!count) throw new Error("관리 기록을 집계하지 못했습니다.");
  return apiJson({ entries: entries.results, total: count.count, page: page.data, pageSize: 25 });
}
