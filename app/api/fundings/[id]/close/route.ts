import { adminClient } from '@/lib/supabase/admin';
import { currentUser } from '@/lib/supabase/server';
import { notifyFunding } from '@/lib/broadcast';
import { fail, ok } from '@/lib/http';

// 주최자 조기 마감 ("선물 확정하기")
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return fail('로그인이 필요해요', 401);
  const sb = adminClient();
  const { data: f } = await sb.from('fundings').select('id, share_id, status').eq('id', id).eq('host_id', user.id).maybeSingle();
  if (!f) return fail('펀딩을 찾을 수 없어요', 404);
  if (f.status === '마감') return fail('이미 마감된 펀딩이에요', 409);
  const { error } = await sb.rpc('close_funding', { p_funding: id });
  if (error) return fail('마감하지 못했어요', 500);
  await notifyFunding(f.share_id);
  return ok({ closed: true });
}
