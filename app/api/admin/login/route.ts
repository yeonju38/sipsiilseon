import { cookies } from 'next/headers';
import { ADMIN_COOKIE, adminToken, checkPassword } from '@/lib/admin-auth';
import { fail, ok } from '@/lib/http';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!process.env.ADMIN_PASSWORD) return fail('ADMIN_PASSWORD 환경변수가 없어요', 500);
  if (!checkPassword(String(body.password ?? ''))) return fail('비밀번호가 맞지 않아요', 401);
  const store = await cookies();
  store.set(ADMIN_COOKIE, adminToken()!, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 8 });
  return ok({ ok: true });
}
