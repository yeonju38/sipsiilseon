import 'server-only';
import { adminClient } from '@/lib/supabase/admin';
import { isDesignId, type DesignId } from '@/lib/rules';

export type PublicCert = { name: string; host: string; product: string; design: DesignId; text: string; certNo: number; code: string; issuedAt: string; shareId: string };

/** 인증서 다시 보기 링크(/c/{code})용. 금액은 읽지도 내려주지도 않는다 */
export async function loadCertificate(code: string): Promise<PublicCert | null> {
  if (!/^[0-9a-f]{12}$/.test(code)) return null;
  const sb = adminClient();
  const { data: c } = await sb.from('certificates').select('design, text, cert_no, share_code, created_at, participation_id').eq('share_code', code).maybeSingle();
  if (!c || !isDesignId(c.design)) return null;
  const { data: p } = await sb.from('participations').select('name, funding_id').eq('id', c.participation_id).single();
  if (!p) return null;
  const { data: f } = await sb.from('fundings').select('product_name, share_id, host_id').eq('id', p.funding_id).single();
  if (!f) return null;
  const { data: h } = await sb.from('hosts').select('name').eq('id', f.host_id).single();
  return { name: p.name, host: h?.name ?? '주최자', product: f.product_name, design: c.design, text: c.text, certNo: c.cert_no, code: c.share_code, issuedAt: c.created_at, shareId: f.share_id };
}
