'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AMOUNT_PRESETS, DESIGNS, amountLabel, kstToday, validateAmount, won, type DesignId, type PublicView } from '@/lib/rules';
import { api } from '@/lib/api-client';
import { browserClient } from '@/lib/supabase/browser';
import { Certificate, type CertData } from './Certificate';
import CertView from './CertView';
import { Busy, Field, Gauge, ProductVisual, TopBar, dday, onEnter, useToast } from './ui';

type Step = 'join' | 'pay' | 'message' | 'pick' | 'cert';
type Cert = { name: string; host: string; product: string; design: DesignId; text: string; certNo: number; code?: string; issuedAt: string };
type MyCert = { name: string; code: string };
const myCertsKey = (shareId: string) => `my-certs:${shareId}`;

// 2~5단계: 참여 화면 → 테스트 결제 → 메시지 → 인증서 디자인 선택 → 인증서
export default function JoinFlow({ shareId }: { shareId: string }) {
  const [v, setV] = useState<PublicView | null>(null);
  const [myCerts, setMyCerts] = useState<MyCert[]>([]);
  const [missing, setMissing] = useState(false);
  const [step, setStep] = useState<Step>('join');
  const [amount, setAmount] = useState<number | 'custom'>(10000);
  const [customAmt, setCustomAmt] = useState('');
  const [name, setName] = useState('');
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [me, setMe] = useState<{ pid: string; token: string } | null>(null);
  const [msg, setMsg] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [car, setCar] = useState(0);
  const [cert, setCert] = useState<Cert | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const sxRef = useRef<number | null>(null);
  const toast = useToast();

  // 서버는 이 응답에 개별 금액을 넣지 않는다 (lib/rules.ts toPublicView)
  const load = useCallback(async () => {
    const r = await api<PublicView>(`/api/public/${shareId}`);
    if (r.ok) setV(r.data); else if (r.status === 404) setMissing(true);
  }, [shareId]);

  // 이 브라우저에서 받은 인증서 목록 (다시 보기 링크)
  useEffect(() => {
    try { setMyCerts(JSON.parse(localStorage.getItem(myCertsKey(shareId)) ?? '[]')); } catch { /* 저장소를 못 쓰면 목록 없이 */ }
  }, [shareId]);

  useEffect(() => {
    load();
    // 다른 기기에서 결제하면 서버가 신호를 보낸다 → 다시 불러와 게이지 갱신
    let cleanup = () => {};
    if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
      const sb = browserClient();
      const ch = sb.channel(`funding:${shareId}`).on('broadcast', { event: 'changed' }, () => load()).subscribe();
      cleanup = () => { sb.removeChannel(ch); };
    }
    const poll = setInterval(load, 15000); // 실시간 신호가 끊겨도 따라오도록
    return () => { cleanup(); clearInterval(poll); };
  }, [load, shareId]);

  if (missing)
    return (
      <><TopBar title="십시일선" /><div className="pad" style={{ textAlign: 'center' }}>
        <div style={{ height: 110 }} /><div style={{ fontSize: 56 }}>🔍</div>
        <h1 className="title-xl" style={{ fontSize: 24 }}>펀딩을 찾을 수 없어요</h1>
        <p className="sub">링크 주소가 맞는지 다시 확인해 주세요.</p></div></>
    );

  if (!v)
    return (
      <><TopBar title="십시일선" /><div className="pad">
        <div className="sk" style={{ height: 200, marginTop: 6 }} /><div className="sk" style={{ height: 26, width: '60%', marginTop: 16 }} />
        <div className="sk" style={{ height: 20, marginTop: 22, borderRadius: 999 }} />
        <div className="sk" style={{ height: 64, marginTop: 22, borderRadius: 22 }} /><div className="sk" style={{ height: 64, marginTop: 10, borderRadius: 22 }} />
      </div></>
    );

  const closed = v.status === '마감';

  function choose(a: number | 'custom') {
    if (closed) return;
    setAmount(a); setErr({}); setStartedAt(new Date().toISOString()); setStep('pay');
  }
  async function pay() {
    const amt = amount === 'custom' ? customAmt : String(amount);
    const e: Record<string, string> = {};
    const ae = validateAmount(amt); if (ae) e.amount = ae;
    if (!name.trim()) e.name = '이름을 입력해 주세요';
    setErr(e); if (Object.keys(e).length) return;
    setBusy('테스트 결제 중');
    const r = await api<{ participationId: string; token: string }>(`/api/public/${shareId}/pay`, {
      method: 'POST', body: JSON.stringify({ name, amount: amt, startedAt }),
    });
    setBusy(null);
    if (!r.ok) { if (r.status === 409) { await load(); setStep('join'); } return r.errors ? setErr(r.errors) : toast.show(r.error); }
    setMe({ pid: r.data.participationId, token: r.data.token });
    load(); setStep('message');
  }
  async function saveMessage(skip = false) {
    if (!me) return;
    if (!skip) {
      setBusy('저장하는 중');
      const r = await api(`/api/participations/${me.pid}/message`, { method: 'POST', body: JSON.stringify({ token: me.token, message: msg, isPublic }) });
      setBusy(null);
      if (!r.ok) return toast.show(r.error);
    }
    setCar(0); setStep('pick');
  }
  async function issue() {
    if (!me) return;
    setBusy('인증서 문구를 만드는 중');
    const r = await api<Cert>(`/api/participations/${me.pid}/certificate`, { method: 'POST', body: JSON.stringify({ token: me.token, design: DESIGNS[car].id }) });
    setBusy(null);
    if (!r.ok) return toast.show(r.error);
    setCert(r.data); setStep('cert');
    if (r.data.code) {
      const next = [...myCerts.filter((c) => c.code !== r.data.code), { name: r.data.name, code: r.data.code }];
      setMyCerts(next);
      try { localStorage.setItem(myCertsKey(shareId), JSON.stringify(next)); } catch { /* 무시 */ }
    }
  }
  /* ---------- 인증서 ---------- */
  if (step === 'cert' && cert)
    return (
      <><TopBar title="주주 인증서" /><div className="pad">
        <CertView cert={cert}>
          <button className="btn btn-g" onClick={() => { setStep('join'); setMe(null); setCert(null); setMsg(''); setName(''); load(); }}>펀딩 화면으로 돌아가기</button>
        </CertView>
      </div></>
    );

  /* ---------- 인증서 디자인 고르기 ---------- */
  if (step === 'pick') {
    const preview: CertData = { name: name.trim(), host: v.hostName, product: v.productName, text: 'AI 문구는 고른 뒤에 새로 만들어요', date: kstToday() };
    const n = DESIGNS.length;
    const slot = (k: number, off: -1 | 0 | 1) => {
      const sc = off === 0 ? 0.7 : 0.5, w = 300 * sc, h = 533 * sc;
      const x = off === 0 ? -w / 2 : off < 0 ? -w / 2 - 128 : -w / 2 + 128;
      return (
        <div key={off} className="slot" style={{ transform: `translate(${x}px, ${-h / 2}px)`, opacity: off === 0 ? 1 : 0.45, zIndex: off === 0 ? 2 : 1 }}>
          <div style={{ width: w, height: h, overflow: 'hidden', borderRadius: 16 * sc, boxShadow: '0 18px 30px -16px rgba(0,0,0,.4)' }}>
            <div className="scaler" style={{ transform: `scale(${sc})` }}><Certificate design={DESIGNS[k].id} data={preview} /></div>
          </div>
        </div>
      );
    };
    return (
      <><TopBar title="인증서 디자인 고르기" /><div className="pad">
        <p className="sub" style={{ marginTop: 4, textAlign: 'center' }}>옆으로 넘겨서 마음에 드는 디자인을 골라 주세요.</p>
        <div className="car" onPointerDown={(e) => { sxRef.current = e.clientX; }} onPointerUp={(e) => { if (sxRef.current === null) return; const dx = e.clientX - sxRef.current; sxRef.current = null; if (Math.abs(dx) > 40) setCar((c) => (c + (dx < 0 ? 1 : -1) + n) % n); }}>
          {slot((car - 1 + n) % n, -1)}{slot((car + 1) % n, 1)}{slot(car, 0)}
          <button className="car-nav l glass" onClick={() => setCar((car - 1 + n) % n)} aria-label="이전 디자인">‹</button>
          <button className="car-nav r glass" onClick={() => setCar((car + 1) % n)} aria-label="다음 디자인">›</button>
        </div>
        <div className="dots">{DESIGNS.map((dd, k) => <i key={dd.id} className={k === car ? 'on' : ''} />)}</div>
        <div className="dname"><b>{DESIGNS[car].name}</b><p>{DESIGNS[car].mood}</p></div>
        <div style={{ marginTop: 16 }}><button className="btn btn-y" onClick={issue}>이 디자인으로 받기</button></div>
      </div>{busy && <Busy text={busy} sub="문구를 만들고 검사하고 있어요" />}{toast.node}</>
    );
  }

  /* ---------- 메시지 ---------- */
  if (step === 'message')
    return (
      <><TopBar title="축하 메시지" /><div className="pad">
        <h1 className="title-xl" style={{ fontSize: 24 }}>결제가 끝났어요</h1>
        <p className="sub">{v.hostName}님에게 축하 한마디 남겨 주세요.</p>
        <div className="glass card stack" style={{ marginTop: 16 }}>
          <textarea className="inp" maxLength={200} placeholder="생일 축하해!" value={msg} onChange={(e) => setMsg(e.target.value)} />
          <div className="seg" role="radiogroup">
            <button className={isPublic ? 'on' : ''} onClick={() => setIsPublic(true)}>공개</button>
            <button className={isPublic ? '' : 'on'} onClick={() => setIsPublic(false)}>비공개</button>
          </div>
          <p className="muted" style={{ margin: '0 4px' }}>{isPublic ? '롤링페이퍼에 모두가 볼 수 있게 올라가요.' : '주최자만 읽을 수 있어요.'}</p>
        </div>
        <div className="stack" style={{ marginTop: 18 }}>
          <button className="btn btn-y" onClick={() => saveMessage()}>메시지 남기기</button>
          <button className="btn btn-g" onClick={() => saveMessage(true)}>메시지 없이 넘어가기</button>
        </div>
      </div>{busy && <Busy text={busy} />}{toast.node}</>
    );

  /* ---------- 테스트 결제 ---------- */
  if (step === 'pay')
    return (
      <><TopBar title="테스트 결제" onBack={() => setStep('join')} /><div className="pad">
        <div className="glass card" style={{ marginTop: 6 }}><div className="muted">보탤 선물</div><div style={{ fontWeight: 700, lineHeight: 1.35 }}>{v.productName}</div></div>
        <div className="glass card stack sec">
          {amount === 'custom'
            ? <Field label="보탤 금액" required error={err.amount}><input className={`inp ${err.amount ? 'bad' : ''}`} inputMode="numeric" placeholder="1,000 ~ 100,000" value={customAmt} onChange={(e) => setCustomAmt(e.target.value)} {...onEnter(pay)} /></Field>
            : <div className="kv"><span>보탤 금액</span><b>{won(amount)}</b></div>}
          <Field label="이름" required error={err.name}><input className={`inp ${err.name ? 'bad' : ''}`} maxLength={20} placeholder="주최자가 알아볼 수 있는 이름" value={name} onChange={(e) => setName(e.target.value)} {...onEnter(pay)} /></Field>
          <p className="muted" style={{ margin: '0 4px' }}>이름은 롤링페이퍼에 보이고, 금액은 주최자만 봐요.</p>
        </div>
        <div className="notice" style={{ marginTop: 14 }}>테스트 결제라 실제로 돈이 나가지 않아요.</div>
        <div style={{ marginTop: 18 }}><button className="btn btn-y" onClick={pay}>{amount === 'custom' ? '테스트 결제하기' : `${won(amount)} 테스트 결제하기`}</button></div>
      </div>{busy && <Busy text={busy} />}{toast.node}</>
    );

  /* ---------- 참여 화면 ---------- */
  return (
    <>
      <TopBar title="십시일선" />
      <div className="pad">
        <ProductVisual name={v.productName} imageUrl={v.imageUrl} />
        <div className="prod-name">{v.productName}</div>
        <div className="meta-row">
          <span className="chip">목표 {won(v.goalPrice)}</span>
          <span className={`chip ${closed ? '' : 'y'}`}>{closed ? '마감' : dday(v.deadline, kstToday())}</span>
          <span className="chip">함께한 사람 {v.participants.length}명</span>
        </div>
        <Gauge rate={v.rate} side="달성률" />
        {closed && <div className="closed-banner">마감된 펀딩이에요</div>}
        <div className="sec"><div className="sec-h"><h2>얼마나 보탤까요?</h2></div>
          <div className="stack">
            {[...AMOUNT_PRESETS, 'custom' as const].map((a) => (
              <button key={a} className="glass amt" disabled={closed} onClick={() => choose(a)}>
                <span className="orb">{a === 'custom' ? '✎' : `${a / 10000}만`}</span>
                <span className="t">{a === 'custom' ? <>직접 정하기<small>내 마음의 크기만큼</small></> : amountLabel(a, v.productName)}</span>
              </button>
            ))}
          </div>
        </div>
        {myCerts.length > 0 && (
          <div className="sec"><div className="sec-h"><h2>내 인증서</h2><small>이 기기에서 받은 인증서</small></div>
            <div className="glass group">{myCerts.map((c) => (
              <a key={c.code} className="row" href={`/c/${c.code}`}><div className="orb">📜</div>
                <div className="main"><div className="nm">{c.name}님의 주주 인증서</div><div className="ds">다시 보기</div></div><div className="rt">›</div></a>))}</div>
          </div>
        )}
        <div className="sec"><div className="sec-h"><h2>롤링페이퍼</h2><small>참여 금액은 주최자만 볼 수 있어요</small></div>
          {v.messages.length
            ? <div className="msgs">{v.messages.slice().reverse().map((m, i) => <div key={i} className="glass msg"><p>{m.message}</p><b>{m.name}</b></div>)}</div>
            : <div className="glass empty">첫 번째 축하 메시지를 남겨보세요 🎉</div>}
          {v.participants.length > 0 && <div className="people" style={{ marginTop: 12 }}>{v.participants.map((p, i) => <span key={i} className="chip">{p.name}</span>)}</div>}
        </div>
      </div>
      {toast.node}
    </>
  );
}
