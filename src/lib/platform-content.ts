import { getCloudflareContext } from "@opennextjs/cloudflare";

export type PlatformContent = {
  intro_headline: string;
  intro_subheadline: string;
  intro_description: string;
  monthly_price: number;
  yearly_price: number;
  updated_at: number;
};

export async function getPlatformContent(env?: CloudflareEnv) {
  const runtime = env ?? (await getCloudflareContext({ async: true })).env;
  const content = await runtime.DB.prepare(`SELECT intro_headline, intro_subheadline, intro_description,
    monthly_price, yearly_price, updated_at FROM platform_site_content WHERE id = 1`).first<PlatformContent>();
  if (!content) throw new Error("사이트 설정이 없습니다. 데이터베이스 마이그레이션을 확인하세요.");
  return content;
}
