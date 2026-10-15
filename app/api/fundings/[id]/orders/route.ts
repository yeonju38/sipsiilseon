import { adminClient } from '@/lib/supabase/admin';
import { currentUser } from '@/lib/supabase/server';
import { validateAddress, validateCart } from '@/lib/rules';
import { fail, ok } from '@/lib/http';

// 7단계: 장바구니 주문 — 담은 상품 전체를 한 번에 결제(포인트 우선, 부족분은 테스트 결제 1번, 남으면 이월)하고 배송지도 1번만 받는다
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return fail('로그인이 필요해요', 401);
  const body = await req.json().catch(() => ({}));

  const cart = validateCart(body.items);
  if (cart.error) return fail(cart.error, 422);
  const errors = validateAddress(body);
  if (Object.keys(errors).length) return fail('입력을 확인해 주세요', 422, { errors });

  const sb = adminClient();
  const { data: f } = await sb.from('fundings').select('product_name, price, status').eq('id', id).eq('host_id', user.id).maybeSingle();
  if (!f) return fail('펀딩을 찾을 수 없어요', 404);
  if (f.status !== '마감') return fail('펀딩을 마감한 뒤에 상품을 고를 수 있어요', 409);

  // 가격은 클라이언트가 보낸 값을 믿지 않고 서버가 다시 읽는다
  const sampleIds = cart.lines.map((l) => l.id).filter((x): x is number => x !== 'target');
  const { data: samples } = sampleIds.length
    ? await sb.from('sample_products').select('id, name, price, emoji').in('id', sampleIds)
    : { data: [] as { id: number; name: string; price: number; emoji: string }[] };
  const items: { name: string; price: number; emoji: string; qty: number }[] = [];
  for (const { id: x, qty } of cart.lines) {
    if (x === 'target') items.push({ name: f.product_name, price: f.price, emoji: '🎁', qty });
    else {
      const p = (samples ?? []).find((s) => s.id === x);
      if (!p) return fail('상품을 찾을 수 없어요', 404);
      items.push({ name: p.name, price: p.price, emoji: p.emoji, qty });
    }
  }

  // 추가 결제는 테스트 결제로 처리 (실제 결제 없음)
  const { data, error } = await sb.rpc('place_order', {
    p_funding: id,
    p_host: user.id,
    p_items: items,
    p_recipient: String(body.recipient).trim(),
    p_phone: String(body.phone).trim(),
    p_address: String(body.address).trim(),
  });
  if (error) return fail('주문하지 못했어요', 500);
  return ok({ order: data }, 201);
}
