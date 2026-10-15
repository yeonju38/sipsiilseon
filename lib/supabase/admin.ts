import 'server-only';
import { createClient } from '@supabase/supabase-js';

/** service role 키를 쓰는 서버 전용 클라이언트. 브라우저 코드에서 import 금지 */
export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Supabase 환경변수(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)가 없습니다');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
