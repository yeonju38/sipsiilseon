import { adminClient } from '@/lib/supabase/admin';
import { notifyFunding } from '@/lib/broadcast';
import { fail, ok } from '@/lib/http';

// 4단계: 메시지 작성 (결제한 본인만: token 확인)
export async function POST(req: Request, ctx: { params: Promise<{ pid: string }> }) {
  const { pid } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const message = String(body.message ?? '').trim();
  if (message.length > 200) return fail('메시지는 200자까지 쓸 수 있어요', 422);

  const sb = adminClient();
  const { data: p } = await sb.from('participations').select('id, token, funding_id').eq('id', pid).maybeSingle();
  if (!p || p.token !== body.token) return fail('메시지를 남길 수 없어요', 403);

  await sb.from('participations').update({ message: message || null, is_public: body.isPublic !== false }).eq('id', pid);
  const { data: f } = await sb.from('fundings').select('share_id').eq('id', p.funding_id).single();
  if (f) await notifyFunding(f.share_id);
  return ok({ saved: true });
}
