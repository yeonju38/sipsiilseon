import { adminClient } from '@/lib/supabase/admin';
import { notifyFunding } from '@/lib/broadcast';
import { parseWon, validateAmount } from '@/lib/rules';
import { fail, ok } from '@/lib/http';

// 3단계: 테스트 결제 (실제 결제 없음)
export async function POST(req: Request, ctx: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const errors: Record<string, string> = {};
  const amountErr = validateAmount(body.amount);
  if (amountErr) errors.amount = amountErr;
  if (!String(body.name ?? '').trim()) errors.name = '이름을 입력해 주세요';
  else if (String(body.name).trim().length > 20) errors.name = '이름은 20자까지 입력할 수 있어요';
  if (Object.keys(errors).length) return fail('입력을 확인해 주세요', 422, { errors });

  const sb = adminClient();
  const { data: f } = await sb.from('fundings').select('id').eq('share_id', shareId).maybeSingle();
  if (!f) return fail('펀딩을 찾을 수 없어요', 404);

  const { data, error } = await sb.rpc('add_participation', {
    p_funding: f.id,
    p_name: String(body.name),
    p_amount: parseWon(body.amount),
    p_started_at: body.startedAt ?? null,
  });
  if (error) {
    if (error.message.includes('CLOSED')) return fail('마감된 펀딩이라 결제할 수 없어요', 409);
    return fail('결제를 처리하지 못했어요', 500);
  }
  const row = Array.isArray(data) ? data[0] : data;
  await notifyFunding(shareId);
  return ok({ participationId: row.out_id, token: row.out_token }, 201);
}
