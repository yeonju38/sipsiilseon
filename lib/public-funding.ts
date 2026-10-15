import 'server-only';
import { adminClient } from '@/lib/supabase/admin';
import { toPublicView } from '@/lib/rules';

/** 공유 링크(shareId)로 외부 공개용 펀딩 정보를 읽는다. toPublicView가 개별 금액을 제거한다 */
export async function loadPublicFunding(shareId: string) {
  const sb = adminClient();
  const { data: f } = await sb.from('fundings').select('id, host_id, product_name, price, image_url, deadline, status, share_id').eq('share_id', shareId).maybeSingle();
  if (!f) return null;
  await sb.rpc('close_if_due', { p_funding: f.id });
  const { data: fresh } = await sb.from('fundings').select('status').eq('id', f.id).single();
  const [parts, host] = await Promise.all([
    sb.from('participations').select('name, amount, message, is_public').eq('funding_id', f.id).order('created_at'),
    sb.from('hosts').select('name').eq('id', f.host_id).single(),
  ]);
  return toPublicView({ ...f, status: fresh?.status ?? f.status }, parts.data ?? [], host.data?.name ?? '');
}
