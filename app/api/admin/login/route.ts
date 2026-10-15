import { cookies } from 'next/headers';
import { ADMIN_COOKIE, adminToken, checkPassword } from '@/lib/admin-auth';
import { adminLoginWait, recordAdminFail, type LoginAttempt } from '@/lib/rules';
import { fail, ok } from '@/lib/http';

// IP별 로그인 실패 기록. 서버 메모리에 두므로 서버가 다시 켜지면 초기화된다(데모 수준의 방어)
const attempts = new Map<string, LoginAttempt>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim();
  const now = Date.now();
  const wait = adminLoginWait(attempts.get(ip), now);
  if (wait > 0) return fail(`로그인 시도가 너무 많아요. ${Math.ceil(wait / 60000)}분 뒤에 다시 시도해 주세요`, 429);

  const body = await req.json().catch(() => ({}));
  if (!process.env.ADMIN_PASSWORD) return fail('ADMIN_PASSWORD 환경변수가 없어요', 500);
  if (!checkPassword(String(body.password ?? ''))) {
    attempts.set(ip, recordAdminFail(attempts.get(ip), now));
    await sleep(800); // 틀릴 때마다 조금 기다리게 해서 마구 대입하는 속도를 늦춘다
    return fail('비밀번호가 맞지 않아요', 401);
  }
  attempts.delete(ip);
  const store = await cookies();
  store.set(ADMIN_COOKIE, adminToken()!, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 8 });
  return ok({ ok: true });
}
