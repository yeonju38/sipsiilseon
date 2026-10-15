import { cookies } from 'next/headers';
import { ADMIN_COOKIE } from '@/lib/admin-auth';
import { ok } from '@/lib/http';

export async function POST() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
  return ok({ ok: true });
}
