import { adminClient } from '@/lib/supabase/admin';
import { generatePhrase } from '@/lib/ai';
import { isDesignId } from '@/lib/rules';
import { fail, ok } from '@/lib/http';

// 5단계: 주주 인증서 (디자인은 참여자가 선택, 문구는 서버에서 AI로 생성·검사)
export async function POST(req: Request, ctx: { params: Promise<{ pid: string }> }) {
  const { pid } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  if (!isDesignId(body.design)) return fail('디자인을 골라 주세요', 422);

  const sb = adminClient();
  const { data: p } = await sb.from('participations').select('id, token, name, amount, funding_id').eq('id', pid).maybeSingle();
  if (!p || p.token !== body.token) return fail('인증서를 받을 수 없어요', 403);

  const { data: existing } = await sb.from('certificates').select('design, text, cert_no, share_code, created_at').eq('participation_id', pid).maybeSingle();
  const { data: f } = await sb.from('fundings').select('product_name, host_id').eq('id', p.funding_id).single();
  const { data: h } = await sb.from('hosts').select('name').eq('id', f!.host_id).single();
  const base = { name: p.name, host: h?.name ?? '주최자', product: f!.product_name };

  if (existing) return ok({ ...base, design: existing.design, text: existing.text, certNo: existing.cert_no, code: existing.share_code, issuedAt: existing.created_at, log: [] });

  const { text, log } = await generatePhrase({ ...base, amount: p.amount });
  const { data: c, error } = await sb
    .from('certificates')
    .insert({ participation_id: pid, design: body.design, text })
    .select('design, text, cert_no, share_code, created_at')
    .single();
  if (error) return fail('인증서를 만들지 못했어요', 500);
  // 인증서 응답에도 금액은 넣지 않는다
  return ok({ ...base, design: c.design, text: c.text, certNo: c.cert_no, code: c.share_code, issuedAt: c.created_at, log }, 201);
}
