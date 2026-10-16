'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { loginIdToEmail } from '@/lib/rules';
import { TopBar } from './ui';

// 데모 앱이라 새 가입은 받지 않고, 테스터 계정 하나로만 로그인한다 (2026-10-16)
// 입력칸 없이 버튼 하나로 테스터 계정에 로그인한다. 공개해도 되는 데모용 계정이다
// (Supabase 설정에서도 새 가입을 꺼 두었다. 화면에서만 막으면 공개 키로 가입할 수 있기 때문)
const DEMO_ID = 'test123';
const DEMO_PASSWORD = 'test123';

export default function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get('next') || '/mypage';
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function loginAsTester() {
    setErr('');
    setBusy(true);
    const sb = browserClient();
    // Supabase에는 아이디로 만든 이메일을 넘긴다
    const res = await sb.auth.signInWithPassword({ email: loginIdToEmail(DEMO_ID), password: DEMO_PASSWORD });
    setBusy(false);
    if (res.error) return setErr('로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요');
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
          <p style={{ margin: 0, fontWeight: 700 }}>테스터 계정으로만 로그인할 수 있어요</p>
          <p className="muted" style={{ margin: 0 }}>버튼을 누르면 테스터 계정(test123)으로 바로 로그인돼요.</p>
          {err && <div className="err" role="alert">{err}</div>}
          <button className="btn btn-y" onClick={loginAsTester} disabled={busy}>{busy ? '로그인하는 중…' : '테스터 계정으로 로그인'}</button>
        </div>
      </div>
    </>
  );
}
