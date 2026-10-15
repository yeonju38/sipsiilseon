import 'server-only';
import { adminClient } from './supabase/admin';

/**
 * 결제·마감이 생기면 참여 화면에 "다시 불러와" 신호만 보낸다.
 * 금액은 신호에 넣지 않는다. 화면은 신호를 받으면 공개용 API를 다시 호출한다.
 */
export async function notifyFunding(shareId: string) {
  try {
    const sb = adminClient();
    const ch = sb.channel(`funding:${shareId}`);
    await ch.send({ type: 'broadcast', event: 'changed', payload: { at: Date.now() } });
    await sb.removeChannel(ch);
  } catch {
    // 실시간 신호가 실패해도 화면은 주기적 새로고침으로 따라온다
  }
}
