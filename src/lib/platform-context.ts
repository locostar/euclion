import { getCloudflareContext } from "@opennextjs/cloudflare";
import { apiError } from "@/lib/api-context";
import { isSameOrigin } from "@/lib/academy-join";
import { createAuth } from "@/lib/auth";

export async function getPlatformContext(request: Request, mutation = false) {
  const { env } = await getCloudflareContext({ async: true });
  const session = await createAuth(env).api.getSession({ headers: request.headers });
  if (!session) return { response: apiError(401, "UNAUTHENTICATED", "로그인이 필요합니다.") };
  if (!env.PLATFORM_ADMIN_USER_ID) return { response: apiError(503, "ADMIN_NOT_CONFIGURED", "서비스 관리자 설정이 필요합니다.") };
  if (session.user.id !== env.PLATFORM_ADMIN_USER_ID) return { response: apiError(403, "ADMIN_REQUIRED", "서비스 관리자만 이용할 수 있습니다.") };
  if (mutation && !isSameOrigin(request, env.BETTER_AUTH_URL)) return { response: apiError(403, "INVALID_ORIGIN", "요청 출처를 확인할 수 없습니다.") };
  return { context: { env, userId: session.user.id } };
}
