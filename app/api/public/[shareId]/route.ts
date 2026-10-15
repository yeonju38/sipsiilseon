import { loadPublicFunding } from '@/lib/public-funding';
import { fail, ok } from '@/lib/http';

// 참여자(비회원)용 응답. toPublicView가 개별 금액을 제거한다.
export async function GET(_req: Request, ctx: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await ctx.params;
  const view = await loadPublicFunding(shareId);
  if (!view) return fail('펀딩을 찾을 수 없어요', 404);
  return ok(view);
}
