'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { loginIdToEmail, validateLoginId } from '@/lib/rules';
import { Field, TopBar, onEnter } from './ui';

// 데모 앱이라 새 가입은 받지 않고, 화면에 적어 둔 테스터 계정으로만 로그인한다 (2026-10-16)
// (Supabase 설정에서도 새 가입을 꺼 두었다. 화면에서만 막으면 공개 키로 가입할 수 있기 때문)
const DEMO_ID = 'test123';
const DEMO_PASSWORD = 'test123';

export default function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get('next') || '/mypage';
  const [f, setF] = useState({ loginId: '', password: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit() {
    const e: Record<string, string> = {};
    const idError = validateLoginId(f.loginId);
    if (idError) e.loginId = idError;
    if (f.password.length < 6) e.password = '비밀번호는 6자 이상으로 입력해 주세요';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const sb = browserClient();
    // 화면에는 아이디만 받고, Supabase에는 아이디로 만든 이메일을 넘긴다
    const res = await sb.auth.signInWithPassword({ email: loginIdToEmail(f.loginId), password: f.password });
    setBusy(false);
    if (res.error) return setErr({ form: '아이디 또는 비밀번호가 맞지 않아요' });
    router.replace(next);
    router.refresh();
  }

  return (
    <>
      <TopBar title="주최자 로그인" back="/" />
      <div className="pad">
        <div className="glass card" style={{ marginTop: 6, fontWeight: 700, textAlign: 'center' }}>데모 앱이에요</div>
        <p className="sub" style={{ marginTop: 12 }}>펀딩을 열고 참여 금액을 확인하려면 로그인이 필요해요. 참여자는 로그인 없이 링크로 참여해요.</p>
        <div className="glass card stack" style={{ marginTop: 14 }}>
          <Field label="아이디" required error={err.loginId}>
            <input className={`inp ${err.loginId ? 'bad' : ''}`} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20}
              value={f.loginId} onChange={(e) => setF({ ...f, loginId: e.target.value })} {...onEnter(submit)} placeholder="영문 소문자·숫자 4~20자" />
          </Field>
          <Field label="비밀번호" required error={err.password}>
            <input className={`inp ${err.password ? 'bad' : ''}`} type="password" autoComplete="current-password" value={f.password}
              onChange={(e) => setF({ ...f, password: e.target.value })} {...onEnter(submit)} />
          </Field>
          {err.form && <div className="err" role="alert">{err.form}</div>}
          <button className="btn btn-y" onClick={submit} disabled={busy}>로그인</button>
        </div>
        <div className="glass card" style={{ marginTop: 14 }}>
          <p style={{ margin: 0, fontWeight: 700 }}>테스터 계정으로만 로그인할 수 있어요</p>
          <p className="muted" style={{ margin: '8px 0 0' }}>아이디: {DEMO_ID}<br />비밀번호: {DEMO_PASSWORD}</p>
        </div>
      </div>
    </>
  );
}
