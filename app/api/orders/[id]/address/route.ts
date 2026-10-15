import { adminClient } from '@/lib/supabase/admin';
import { currentUser } from '@/lib/supabase/server';
import { validateAddress } from '@/lib/rules';
import { fail, ok } from '@/lib/http';

// 8단계 전: 주최자 배송지 입력 → 주문 접수
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return fail('로그인이 필요해요', 401);
  const body = await req.json().catch(() => ({}));
  const errors = validateAddress(body);
  if (Object.keys(errors).length) return fail('입력을 확인해 주세요', 422, { errors });

  const sb = adminClient();
  const { data: o } = await sb.from('orders').select('id, status').eq('id', id).eq('host_id', user.id).maybeSingle();
  if (!o) return fail('주문을 찾을 수 없어요', 404);
  const { error } = await sb
    .from('orders')
    .update({
      recipient: body.recipient.trim(),
      phone: body.phone.trim(),
      address: body.address.trim(),
      status: o.status === '배송지대기' ? '접수' : o.status,
    })
    .eq('id', id);
  if (error) return fail('배송지를 저장하지 못했어요', 500);
  return ok({ saved: true });
}
