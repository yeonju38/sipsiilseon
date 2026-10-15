'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { loginIdToEmail, validateLoginId } from '@/lib/rules';
import { Field, TopBar, onEnter } from './ui';

export default function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get('next') || '/mypage';
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [f, setF] = useState({ name: '', loginId: '', password: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit() {
    const e: Record<string, string> = {};
    if (mode === 'signup' && !f.name.trim()) e.name = '이름을 입력해 주세요';
    const idError = validateLoginId(f.loginId);
    if (idError) e.loginId = idError;
    if (f.password.length < 6) e.password = '비밀번호는 6자 이상으로 입력해 주세요';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const sb = browserClient();
    // 화면에는 아이디만 받고, Supabase에는 아이디로 만든 이메일을 넘긴다
    const email = loginIdToEmail(f.loginId);
    const res = mode === 'signup'
      ? await sb.auth.signUp({ email, password: f.password, options: { data: { name: f.name.trim() } } })
      : await sb.auth.signInWithPassword({ email, password: f.password });
    setBusy(false);
    if (res.error) return setErr({ form: mode === 'signup' ? '가입하지 못했어요. 이미 쓰고 있는 아이디인지 확인해 주세요' : '아이디 또는 비밀번호가 맞지 않아요' });
    if (mode === 'signup' && !res.data.session) return setErr({ form: '가입 확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요' });
    router.replace(next);
    router.refresh();
  }

  return (
    <>
      <TopBar title="주최자 로그인" back="/" />
      <div className="pad">
        <p className="sub" style={{ marginTop: 6 }}>펀딩을 열고 참여 금액을 확인하려면 로그인이 필요해요. 참여자는 로그인 없이 링크로 참여해요.</p>
        <div className="seg" style={{ marginTop: 18 }}>
          <button className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setErr({}); }}>로그인</button>
          <button className={mode === 'signup' ? 'on' : ''} onClick={() => { setMode('signup'); setErr({}); }}>가입하기</button>
        </div>
        <div className="glass card stack" style={{ marginTop: 14 }}>
          {mode === 'signup' && (
            <Field label="이름" required error={err.name}>
              <input className={`inp ${err.name ? 'bad' : ''}`} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} {...onEnter(submit)} placeholder="펀딩에 보일 이름" />
            </Field>
          )}
          <Field label="아이디" required error={err.loginId}>
            <input className={`inp ${err.loginId ? 'bad' : ''}`} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20}
              value={f.loginId} onChange={(e) => setF({ ...f, loginId: e.target.value })} {...onEnter(submit)} placeholder="영문 소문자·숫자 4~20자" />
          </Field>
          <Field label="비밀번호" required error={err.password}>
            <input className={`inp ${err.password ? 'bad' : ''}`} type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={f.password}
              onChange={(e) => setF({ ...f, password: e.target.value })} {...onEnter(submit)} />
          </Field>
          {err.form && <div className="err" role="alert">{err.form}</div>}
          <button className="btn btn-y" onClick={submit} disabled={busy}>{mode === 'signup' ? '가입하고 시작하기' : '로그인'}</button>
        </div>
      </div>
    </>
  );
}
