import { adminClient } from '@/lib/supabase/admin';
import { currentUser } from '@/lib/supabase/server';
import { achievementRate } from '@/lib/rules';
import { fail, ok } from '@/lib/http';

// 주최자 본인 요청일 때만 참여자별 금액을 내려준다
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return fail('로그인이 필요해요', 401);
  const sb = adminClient();

  await sb.rpc('close_if_due', { p_funding: id });
  const { data: f } = await sb.from('fundings').select('*').eq('id', id).eq('host_id', user.id).maybeSingle();
  if (!f) return fail('펀딩을 찾을 수 없어요', 404);

  const [parts, orders, lastAddr, host, logs, earned] = await Promise.all([
    sb.from('participations').select('id, name, amount, message, is_public, created_at').eq('funding_id', id).order('created_at'),
    sb.from('orders').select('*, order_items(id, name, emoji, price, qty, sort)').eq('funding_id', id).order('created_at'),
    // 다음 주문 때 자동으로 채워 줄 직전 배송지 (펀딩이 달라도 같은 주최자의 가장 최근 주문)
    sb.from('orders').select('recipient, phone, address').eq('host_id', user.id).not('address', 'is', null).order('created_at', { ascending: false }).limit(1),
    sb.from('hosts').select('name, points').eq('id', user.id).single(),
    sb.from('point_logs').select('type, amount, note, created_at').eq('host_id', user.id).order('created_at', { ascending: false }).limit(20),
    // 이 펀딩을 마감하며 적립된 포인트 (포인트 잔액은 주최자 계정 전체로 합쳐지므로 따로 보여 준다)
    sb.from('point_logs').select('amount').eq('host_id', user.id).eq('funding_id', id).eq('type', '적립'),
  ]);
  const list = parts.data ?? [];
  const total = list.reduce((a, p) => a + p.amount, 0);
  return ok({
    funding: f,
    total,
    rate: achievementRate(total, f.price),
    participations: list,
    orders: orders.data ?? [],
    lastAddress: lastAddr.data?.[0] ?? null,
    hostName: host.data?.name ?? '',
    points: host.data?.points ?? 0,
    fundingEarned: (earned.data ?? []).reduce((a, l) => a + l.amount, 0),
    pointLogs: logs.data ?? [],
  });
}
