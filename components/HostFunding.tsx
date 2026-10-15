'use client';
import { useCallback, useEffect, useState } from 'react';
import { BANDS, CART_MAX_ITEMS, CART_MAX_QTY, ORDER_STEPS, cartSummary, clampQty, kstToday, pts, validateAddress, won } from '@/lib/rules';
import { api } from '@/lib/api-client';
import { Busy, Field, Gauge, ProductVisual, Sheet, TopBar, dday, onEnter, useToast } from './ui';

type Funding = { id: string; product_name: string; price: number; image_url: string | null; deadline: string; status: '진행중' | '마감'; share_id: string };
type Part = { id: string; name: string; amount: number; message: string | null; is_public: boolean };
type Item = { id: string; name: string; emoji: string | null; price: number; qty: number; sort: number };
type Order = { id: string; order_no: number; total_price: number; point_used: number; extra_paid: number; status: string; tracking: string | null;
  recipient: string | null; phone: string | null; address: string | null; order_items: Item[] };
type Addr = { recipient: string; phone: string; address: string };
type Data = { funding: Funding; total: number; rate: number; participations: Part[]; orders: Order[]; hostName: string; points: number; fundingEarned: number; lastAddress: Addr | null };
type Product = { id: number; name: string; price: number; band: string; emoji: string };
type Pick = { id: number | 'target'; name: string; price: number; band: string; emoji: string; qty?: number };

// 6~7단계: 주최자 마이페이지 / 상품 고르기(장바구니) / 한 번에 결제 + 배송지 1회 입력
export default function HostFunding({ id, justCreated, siteUrl }: { id: string; justCreated: boolean; siteUrl: string }) {
  const [d, setD] = useState<Data | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [view, setView] = useState<'summary' | 'shop' | 'checkout'>('summary');
  const [products, setProducts] = useState<Product[]>([]);
  const [band, setBand] = useState('전체');
  const [cart, setCart] = useState<Pick[]>([]);
  const [cartReady, setCartReady] = useState(false);
  const [askClose, setAskClose] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [addr, setAddr] = useState<Addr>({ recipient: '', phone: '', address: '' });
  const [addrTouched, setAddrTouched] = useState(false);
  const [err, setErr] = useState<Record<string, string>>({});
  const toast = useToast();

  const load = useCallback(async () => {
    const r = await api<Data>(`/api/fundings/${id}`);
    if (r.ok) setD(r.data); else if (r.status === 404) setNotFound(true);
  }, [id]);
  useEffect(() => { load(); }, [load]);
  // 장바구니는 이 브라우저에 저장해 두어 새로고침해도 남는다
  useEffect(() => {
    try { const raw = localStorage.getItem(`cart:${id}`); if (raw) setCart((JSON.parse(raw) as Pick[]).map((c) => ({ ...c, qty: clampQty(c.qty ?? 1) }))); } catch { /* 저장소를 못 쓰면 메모리에서만 */ }
    setCartReady(true);
  }, [id]);
  useEffect(() => {
    if (!cartReady) return;
    try { localStorage.setItem(`cart:${id}`, JSON.stringify(cart)); } catch { /* 무시 */ }
  }, [cart, cartReady, id]);
  // 직전 배송지를 자동으로 채운다 (사용자가 직접 고치기 시작하면 덮어쓰지 않는다)
  useEffect(() => {
    if (d?.lastAddress && !addrTouched) setAddr(d.lastAddress);
  }, [d, addrTouched]);
  useEffect(() => {
    if (view === 'shop' && !products.length) api<{ products: Product[] }>('/api/products').then((r) => r.ok && setProducts(r.data.products));
  }, [view, products.length]);

  if (notFound) return <><TopBar title="마이페이지" back="/mypage" /><div className="pad"><div className="glass empty sec">펀딩을 찾을 수 없어요.</div></div></>;
  if (!d) return <><TopBar title="마이페이지" back="/mypage" /><div className="pad"><div className="sk" style={{ height: 180, marginTop: 6 }} /><div className="sk" style={{ height: 120, marginTop: 16 }} /></div></>;

  const f = d.funding;
  const closed = f.status === '마감';
  const shareUrl = `${siteUrl || (typeof window !== 'undefined' ? window.location.origin : '')}/f/${f.share_id}`;
  const copy = () => navigator.clipboard?.writeText(shareUrl).then(() => toast.show('링크를 복사했어요'), () => toast.show('링크를 길게 눌러 복사해 주세요'));

  async function closeNow() {
    setAskClose(false); setBusy('마감하는 중');
    const r = await api(`/api/fundings/${id}/close`, { method: 'POST' });
    setBusy(null);
    if (!r.ok) return toast.show(r.error);
    await load(); toast.show('펀딩을 마감했어요. 모인 금액이 포인트가 됐어요');
  }
  const inCart = (pid: Pick['id']) => cart.some((c) => c.id === pid);
  function toggle(p: Pick) {
    if (inCart(p.id)) return setCart(cart.filter((c) => c.id !== p.id));
    if (cart.length >= CART_MAX_ITEMS) return toast.show(`한 번에 ${CART_MAX_ITEMS}종류까지 담을 수 있어요`);
    setCart([...cart, { ...p, qty: 1 }]);
  }
  const setQty = (pid: Pick['id'], q: number) => setCart(cart.map((c) => (c.id === pid ? { ...c, qty: clampQty(q) } : c)));
  const sum = cartSummary(d.points, cart.map((c) => ({ price: c.price, qty: c.qty ?? 1 })));

  async function checkout() {
    const e = validateAddress(addr); setErr(e);
    if (Object.keys(e).length) return;
    setBusy(sum.extra ? '테스트 결제 중' : '주문하는 중');
    const r = await api<{ order: Order }>(`/api/fundings/${id}/orders`, { method: 'POST', body: JSON.stringify({ items: cart.map((c) => ({ id: c.id, qty: c.qty ?? 1 })), ...addr }) });
    setBusy(null);
    if (!r.ok) { setErr(r.errors ?? { form: r.error }); return toast.show(r.error); }
    setCart([]); setAddrTouched(false); setErr({});
    await load(); setView('summary'); toast.show('주문이 접수됐어요');
  }

  /* ---------- 장바구니 · 한 번에 결제 ---------- */
  if (view === 'checkout') {
    if (!cart.length)
      return (<><TopBar title="장바구니" onBack={() => setView('shop')} /><div className="pad"><div className="glass empty sec">담은 상품이 없어요.</div>
        <div style={{ marginTop: 16 }}><button className="btn btn-y" onClick={() => setView('shop')}>상품 고르러 가기</button></div></div>{toast.node}</>);
    const setA = (k: keyof Addr, v: string) => { setAddrTouched(true); setAddr({ ...addr, [k]: v }); };
    return (
      <>
        <TopBar title="장바구니" onBack={() => setView('shop')} />
        <div className="pad">
          <div className="sec" style={{ marginTop: 6 }}><div className="sec-h"><h2>담은 상품 {sum.count}개</h2><button className="linkbtn" style={{ padding: 0 }} onClick={() => setView('shop')}>더 담기</button></div>
            <div className="glass group">{cart.map((c) => (
              <div key={String(c.id)} className="row">
                <div className="orb">{c.emoji}</div><div className="main"><div className="nm">{c.name}</div><div className="ds">{won(c.price)}</div>
                  <div className="qty" role="group" aria-label="수량">
                    <button aria-label="하나 빼기" disabled={(c.qty ?? 1) <= 1} onClick={() => setQty(c.id, (c.qty ?? 1) - 1)}>−</button>
                    <b>{c.qty ?? 1}</b>
                    <button aria-label="하나 더" disabled={(c.qty ?? 1) >= CART_MAX_QTY} onClick={() => setQty(c.id, (c.qty ?? 1) + 1)}>+</button></div></div>
                <div className="rt">{won(c.price * (c.qty ?? 1))}</div>
                <button className="x-btn" aria-label={`${c.name} 빼기`} onClick={() => setCart(cart.filter((x) => x.id !== c.id))}>✕</button>
              </div>))}</div></div>

          <div className="glass card sec">
            <div className="kv"><span>상품 합계</span><b>{won(sum.total)}</b></div>
            <div className="kv"><span>포인트 사용</span><b>{pts(sum.used)}</b></div>
            <div className="kv"><span>추가 결제 (테스트)</span><b className={sum.extra ? 'plus' : ''}>{won(sum.extra)}</b></div>
            <div className="kv total"><span>남는 포인트 (이월)</span><b className={sum.left ? 'carry' : ''}>{pts(sum.left)}</b></div>
          </div>

          <div className="sec"><div className="sec-h"><h2>배송지</h2>{d.lastAddress && !addrTouched && <small>직전 배송지를 불러왔어요</small>}</div>
            <div className="glass card stack">
              <Field label="받는 사람" required error={err.recipient}><input className={`inp ${err.recipient ? 'bad' : ''}`} value={addr.recipient} onChange={(e) => setA('recipient', e.target.value)} {...onEnter(checkout)} /></Field>
              <Field label="연락처" required error={err.phone}><input className={`inp ${err.phone ? 'bad' : ''}`} inputMode="tel" placeholder="010-0000-0000" value={addr.phone} onChange={(e) => setA('phone', e.target.value)} {...onEnter(checkout)} /></Field>
              <Field label="주소" required error={err.address}><input className={`inp ${err.address ? 'bad' : ''}`} placeholder="도로명 주소와 상세 주소" value={addr.address} onChange={(e) => setA('address', e.target.value)} {...onEnter(checkout)} /></Field>
              {err.form && <div className="err">{err.form}</div>}
            </div>
            <p className="muted" style={{ margin: '8px 4px 0' }}>입력한 주소로 운영자가 대신 주문해 보내드려요. 상품 {sum.count}개가 한 번에 접수돼요.</p>
          </div>
          <div style={{ marginTop: 20 }}><button className="btn btn-y" onClick={checkout}>{sum.extra ? `${won(sum.extra)} 결제하고 주문` : '포인트로 주문'}</button></div>
        </div>
        {busy && <Busy text={busy} />}{toast.node}
      </>
    );
  }

  /* ---------- 상품 고르기 (담기) ---------- */
  if (view === 'shop') {
    const list = products.filter((p) => band === '전체' || p.band === band);
    const target: Pick = { id: 'target', name: f.product_name, price: f.price, band: '목표', emoji: '🎁' };
    const state = (p: Pick) => inCart(p.id)
      ? <span className="chip on add-chip">담음 ✓</span>
      : <span className="chip add-chip">담기</span>;
    return (
      <>
        <TopBar title="상품 고르기" onBack={() => setView('summary')} />
        <div className="pad">
          <div className="glass card" style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="orb lg">P</div><div><div className="muted">사용할 수 있는 포인트 (내 전체)</div><div className="big-num" style={{ fontSize: 28 }}>{pts(d.points)}</div></div>
          </div>
          <p className="muted" style={{ margin: '10px 4px 0' }}>마음에 드는 상품을 모두 담아 두고, 장바구니에서 한 번에 결제해요.</p>
          <div className="sec"><div className="sec-h"><h2>목표 상품</h2><small>처음 등록한 상품</small></div>
            <div className="glass group"><button className="row" onClick={() => toggle(target)}>
              <div className="orb">🎁</div><div className="main"><div className="nm">{f.product_name}</div><div className="ds">{won(f.price)}</div></div>
              <div className="rt">{state(target)}</div></button></div></div>
          <div className="sec"><div className="sec-h"><h2>샘플 상품</h2><small>카카오톡 선물하기 인기순 참고</small></div>
            <div className="chips">{['전체', ...BANDS].map((b) => <button key={b} className={`chip ${band === b ? 'on' : ''}`} onClick={() => setBand(b)}>{b}</button>)}</div>
            {list.length ? <div className="glass group">{list.map((p) => (
              <button key={p.id} className="row" onClick={() => toggle(p)}>
                <div className="orb">{p.emoji}</div><div className="main"><div className="nm">{p.name}</div><div className="ds">{won(p.price)} · {p.band}</div></div>
                <div className="rt">{state(p)}</div></button>))}</div>
              : <div className="sk" style={{ height: 240 }} />}
          </div>
          {cart.length > 0 && <div className="cartbar-space" />}
        </div>
        {cart.length > 0 && (
          <div className="cartbar glass">
            <div className="cartbar-info"><b>{sum.count}개 · {won(sum.total)}</b>
              <small className={sum.extra ? 'plus' : 'carry'}>{sum.extra ? `${won(sum.extra)} 추가 결제` : sum.left ? `${pts(sum.left)} 이월` : '포인트로 딱 맞게'}</small></div>
            <button className="btn btn-y" onClick={() => { setErr({}); setView('checkout'); }}>장바구니 보기</button>
          </div>
        )}
        {busy && <Busy text={busy} />}{toast.node}
      </>
    );
  }

  /* ---------- 요약 ---------- */
  const hasOrder = d.orders.length > 0;
  const delivered = d.orders.some((o) => o.status === '배송완료');
  return (
    <>
      <TopBar title="마이페이지" back="/mypage" />
      <div className="pad">
        {justCreated && (
          <div className="glass card" style={{ marginTop: 6 }}>
            <b>펀딩이 열렸어요</b>
            <p className="muted" style={{ margin: '4px 0 10px' }}>카카오톡이나 인스타 스토리에 링크를 공유해 주세요.</p>
            <div className="link-box"><span style={{ flex: 1 }}>{shareUrl}</span><button onClick={copy}>복사</button></div>
          </div>
        )}
        <ProductVisual name={f.product_name} imageUrl={f.image_url} />
        <div className="glass card">
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.3 }}>{f.product_name}</div><div className="muted">목표 {won(f.price)} · {f.deadline}까지</div></div>
            <span className={`chip ${closed ? '' : 'y'}`}>{closed ? '마감' : dday(f.deadline, kstToday())}</span>
          </div>
          <Gauge rate={d.rate} side={`모인 금액 ${won(d.total)}`} />
          {!closed && <>
            <button className="btn btn-y" style={{ marginTop: 18 }} onClick={() => setAskClose(true)}>선물 확정하기</button>
            <p className="muted" style={{ margin: '8px 4px 0', textAlign: 'center' }}>지금 마감하면 모인 금액이 선물 포인트로 바뀌어요.</p>
          </>}
        </div>

        {closed && (
          <div className="glass card sec">
            {/* 포인트는 주최자 계정 전체로 합쳐진다. 이 펀딩에서 적립한 양을 함께 보여 줘서 헷갈리지 않게 */}
            <div className="muted">내 선물 포인트 (전체)</div><div className="big-num">{pts(d.points)}</div>
            <div className="muted" style={{ marginTop: 2 }}>
              이 펀딩에서 적립 {pts(d.fundingEarned)}{d.points > d.fundingEarned ? ' · 다른 펀딩 포인트와 합쳐서 쓸 수 있어요' : ''}
            </div>
            <div className="steps">
              <div className="step done"><i />포인트 전환</div>
              <div className={`step ${hasOrder ? 'done' : ''}`}><i />상품 고르기</div>
              <div className={`step ${delivered ? 'done' : ''}`}><i />배송</div>
            </div>
            <button className="btn btn-y" style={{ marginTop: 16 }} onClick={() => setView('shop')}>{hasOrder ? (d.points > 0 ? '남은 포인트로 더 고르기' : '추가로 구매하기') : '상품 고르기'}</button>
          </div>
        )}

        {hasOrder && (
          <div className="sec"><div className="sec-h"><h2>주문</h2></div>
            {d.orders.slice().reverse().map((o) => {
              const idx = ORDER_STEPS.indexOf(o.status as (typeof ORDER_STEPS)[number]);
              const its = o.order_items.slice().sort((x, y) => x.sort - y.sort);
              return (
                <div key={o.id} className="glass card" style={{ marginBottom: 10 }}>
                  <div style={{ fontWeight: 700, marginBottom: 8 }}>주문 #{o.order_no} · 상품 {its.reduce((a, it) => a + (it.qty ?? 1), 0)}개</div>
                  <div className="order-items">{its.map((it) => (
                    <div key={it.id} className="oi"><span className="oi-emoji">{it.emoji ?? '🎁'}</span><span className="oi-name">{it.name}{(it.qty ?? 1) > 1 && <> × {it.qty}</>}</span><span className="oi-price">{won(it.price * (it.qty ?? 1))}</span></div>))}</div>
                  <div className="kv total" style={{ marginTop: 8 }}><span>합계</span><b>{won(o.total_price)}</b></div>
                  <div className="muted" style={{ marginTop: 2 }}>포인트 {pts(o.point_used)}{o.extra_paid ? ` · 추가 결제 ${won(o.extra_paid)}` : ''}</div>
                  {o.address && <div className="muted" style={{ marginTop: 6 }}>{o.recipient} · {o.phone}<br />{o.address}</div>}
                  <div className="ostat">{ORDER_STEPS.map((s, i) => <span key={s} className={i <= idx ? 'done' : ''}><i />{s}</span>)}</div>
                  {o.tracking && <div className="muted" style={{ marginTop: 8 }}>송장번호 {o.tracking}</div>}
                </div>
              );
            })}
          </div>
        )}

        <div className="sec"><div className="sec-h"><h2>참여자 {d.participations.length}명</h2><small>금액은 주최자만 볼 수 있어요</small></div>
          {d.participations.length ? (
            <div className="glass group">
              {d.participations.slice().reverse().map((p, i) => (
                <div key={p.id} className="row">
                  <div className="orb">{d.participations.length - i}</div>
                  <div className="main"><div className="nm">{p.name}</div>
                    <div className="ds">{p.message ? <>{p.message} <span className={`tag ${p.is_public ? 'y' : ''}`}>{p.is_public ? '공개' : '비공개'}</span></> : '메시지 없음'}</div></div>
                  <div className="rt">{won(p.amount)}</div>
                </div>
              ))}
            </div>
          ) : <div className="glass empty">아직 참여한 사람이 없어요.<br />링크를 공유해 보세요.</div>}
        </div>

        <div className="sec"><div className="sec-h"><h2>공유 링크</h2></div>
          <div className="link-box"><span style={{ flex: 1 }}>{shareUrl}</span><button onClick={copy}>복사</button></div></div>
      </div>

      {askClose && (
        <Sheet onClose={() => setAskClose(false)}>
          <h3>지금 펀딩을 마감할까요?</h3>
          <p>마감하면 더 이상 참여를 받지 않고, 모인 {won(d.total)}이 선물 포인트로 바뀌어요.</p>
          <div className="btn-row"><button className="btn btn-g" onClick={() => setAskClose(false)}>취소</button><button className="btn btn-y" onClick={closeNow}>마감하기</button></div>
        </Sheet>
      )}
      {busy && <Busy text={busy} />}{toast.node}
    </>
  );
}
