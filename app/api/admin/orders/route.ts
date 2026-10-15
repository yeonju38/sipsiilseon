import { adminClient } from '@/lib/supabase/admin';
import { isAdmin } from '@/lib/admin-auth';
import { fail, ok } from '@/lib/http';

// 관리자 주문 목록: 주문마다 주최자 이름과 펀딩 상품명을 함께 내려 이용자별로 나눠 볼 수 있게 한다
export async function GET() {
  if (!(await isAdmin())) return fail('관리자만 볼 수 있어요', 401);
  const { data } = await adminClient()
    .from('orders')
    .select('*, order_items(id, name, emoji, price, qty, sort), fundings(product_name), hosts(name)')
    .order('created_at', { ascending: false });
  const orders = (data ?? []).map(({ fundings, hosts, ...o }) => ({
    ...o,
    host_name: (hosts as { name?: string } | null)?.name ?? '주최자',
    funding_name: (fundings as { product_name?: string } | null)?.product_name ?? '',
  }));
  return ok({ orders });
}
