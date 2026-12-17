import { z } from "zod";
import { apiError, apiJson } from "@/lib/api-context";
import { getPlatformContent } from "@/lib/platform-content";
import { getPlatformContext } from "@/lib/platform-context";
import { parseJson } from "@/lib/request-validation";

const input = z.object({
  introHeadline: z.string().trim().min(1).max(50),
  introSubheadline: z.string().trim().min(1).max(50),
  introDescription: z.string().trim().min(1).max(160),
  monthlyPrice: z.number().int().min(0).max(1000000000),
  yearlyPrice: z.number().int().min(0).max(1000000000),
  updatedAt: z.number().int().min(0),
});

export async function GET(request: Request) {
  const result = await getPlatformContext(request);
  if ("response" in result) return result.response;
  return apiJson(await getPlatformContent(result.context.env));
}

export async function PUT(request: Request) {
  const result = await getPlatformContext(request, true);
  if ("response" in result) return result.response;
  const parsed = await parseJson(request, input);
  if ("response" in parsed) return parsed.response;
  const { env, userId } = result.context;
  const data = parsed.data;
  const now = Math.max(Date.now(), data.updatedAt + 1);
  const results = await env.DB.batch([
    env.DB.prepare(`UPDATE platform_site_content SET intro_headline = ?, intro_subheadline = ?, intro_description = ?,
      monthly_price = ?, yearly_price = ?, updated_at = ? WHERE id = 1 AND updated_at = ?`)
      .bind(data.introHeadline, data.introSubheadline, data.introDescription, data.monthlyPrice, data.yearlyPrice, now, data.updatedAt),
    env.DB.prepare(`INSERT INTO platform_audit (id, actor_id, action, created_at)
      SELECT ?, ?, 'site_content_updated', ? WHERE changes() = 1`).bind(crypto.randomUUID(), userId, now),
  ]);
  if (!results[0].meta.changes) return apiError(409, "CONTENT_CHANGED", "다른 곳에서 내용이 변경되었습니다. 새로고침 후 다시 수정해 주세요.");
  return apiJson({ updated: true, updatedAt: now });
}
