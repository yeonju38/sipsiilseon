'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { parseShareCode } from '@/lib/rules';
import { Field, TopBar, onEnter } from './ui';

// 첫 화면: 펀딩을 만들러 왔는지(주최자), 참여하러 왔는지(참여자) 먼저 고르게 한다
export default function HomeChooser({ loggedIn }: { loggedIn: boolean }) {
  const router = useRouter();
  const [view, setView] = useState<'pick' | 'join'>('pick');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function goJoin() {
    const shareId = parseShareCode(code);
    if (!shareId) return setErr('공유받은 링크나 8자리 코드를 입력해 주세요');
    setErr('');
    setBusy(true);
    // 이동하기 전에 펀딩이 있는지 먼저 확인해서, 없으면 입력칸 아래에 알려준다
    const res = await fetch(`/api/public/${shareId}`).catch(() => null);
    if (!res || !res.ok) {
      setBusy(false);
      return setErr('펀딩을 찾을 수 없어요. 링크나 코드를 다시 확인해 주세요');
    }
    router.push(`/f/${shareId}`);
  }

  if (view === 'join')
    return (
      <>
        <TopBar title="펀딩 참여하기" onBack={() => { setView('pick'); setErr(''); }} />
        <div className="pad">
          <p className="sub" style={{ marginTop: 6 }}>친구에게 받은 펀딩 링크를 붙여넣거나, 링크 맨 뒤의 8자리 코드를 입력해 주세요.</p>
          <div className="glass card stack" style={{ marginTop: 16 }}>
            <Field label="링크 또는 코드" required error={err}>
              <input className={`inp ${err ? 'bad' : ''}`} value={code} onChange={(e) => setCode(e.target.value)} {...onEnter(goJoin)}
                autoCapitalize="none" spellCheck={false} placeholder="예: https://…/f/Ab3x9Zk1" />
            </Field>
            <button className="btn btn-y" onClick={goJoin} disabled={busy}>{busy ? '찾는 중…' : '참여하러 가기'}</button>
          </div>
          <p className="muted" style={{ margin: '14px 4px 0' }}>참여는 로그인 없이 할 수 있어요. 받은 링크를 바로 눌러도 돼요.</p>
        </div>
      </>
    );

  return (
    <div className="pad">
      <div style={{ height: 70 }} />
      <div className="orb lg" style={{ margin: '0 4px' }}>선</div>
      <h1 className="title-xl">십시일선</h1>
      <p className="sub">지인들이 소액씩 보태서, 생일에 진짜 갖고 싶던 선물 하나를 받는 생일 펀딩.</p>
      <p className="sub" style={{ marginTop: 28, fontWeight: 700, color: 'var(--ink)' }}>어떻게 오셨어요?</p>
      <div className="stack" style={{ marginTop: 12 }}>
        <Link className="glass card pick" href={loggedIn ? '/mypage' : '/login?next=/mypage'}>
          <span className="pick-ic" aria-hidden>🎂</span>
          <span className="pick-tx"><b>내 생일 펀딩 만들기</b><small>펀딩을 열고 모인 금액을 확인해요 (주최자)</small></span>
          <span className="pick-go" aria-hidden>›</span>
        </Link>
        <button className="glass card pick" onClick={() => setView('join')}>
          <span className="pick-ic" aria-hidden>🎁</span>
          <span className="pick-tx"><b>친구 펀딩 참여하기</b><small>받은 링크나 코드로 마음을 보태요 (참여자)</small></span>
          <span className="pick-go" aria-hidden>›</span>
        </button>
      </div>
      <p className="muted" style={{ margin: '24px 4px 0' }}>데모 포트폴리오예요. 모든 결제는 테스트 결제라 실제로 돈이 나가지 않아요.</p>
    </div>
  );
}
