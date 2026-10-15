import { adminClient } from '@/lib/supabase/admin';
import { isAdmin } from '@/lib/admin-auth';
import { ORDER_STATUSES } from '@/lib/rules';
import { fail, ok } from '@/lib/http';

// 8단계: 관리자 대리구매 처리 (상태·송장번호 수동 변경)
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return fail('관리자만 바꿀 수 있어요', 401);
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  if (!ORDER_STATUSES.includes(body.status)) return fail('상태 값이 올바르지 않아요', 422);
  const { error } = await adminClient()
    .from('orders')
    .update({ status: body.status, tracking: String(body.tracking ?? '').trim() || null })
    .eq('id', id);
  if (error) return fail('저장하지 못했어요', 500);
  return ok({ saved: true });
}
