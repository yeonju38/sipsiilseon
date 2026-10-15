import { adminClient } from '@/lib/supabase/admin';
import { isAdmin } from '@/lib/admin-auth';
import { adminStats } from '@/lib/rules';
import { fail, ok } from '@/lib/http';

// 관리자 통계: 개수와 달성률만 (금액 합계는 내려주지 않는다)
export async function GET() {
  if (!(await isAdmin())) return fail('관리자만 볼 수 있어요', 401);
  const sb = adminClient();
  const [f, p, o, c] = await Promise.all([
    sb.from('fundings').select('id, price, status'),
    sb.from('participations').select('funding_id, amount'),
    sb.from('orders').select('status'),
    sb.from('certificates').select('id', { count: 'exact', head: true }),
  ]);
  return ok({ stats: adminStats({ fundings: f.data ?? [], participations: p.data ?? [], orders: o.data ?? [], certificates: c.count ?? 0 }) });
}
