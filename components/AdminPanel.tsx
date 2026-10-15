'use client';
import { useCallback, useEffect, useState } from 'react';
import { ORDER_STATUSES, filterAdminOrders, groupByHost, pts, won, type AdminStats } from '@/lib/rules';
import { api } from '@/lib/api-client';
import { Field, TopBar, onEnter, useToast } from './ui';

type Item = { id: string; name: string; emoji: string | null; price: number; qty: number; sort: number };
type Order = { id: string; order_no: number; total_price: number; point_used: number; extra_paid: number;
  recipient: string | null; phone: string | null; address: string | null; status: string; tracking: string | null; order_items: Item[];
  host_name: string; funding_name: string };

// 8단계: 관리자 페이지 (대리구매 후 상태·송장번호를 수동으로 변경)
export default function AdminPanel({ initialAuthed }: { initialAuthed: boolean }) {
  const [authed, setAuthed] = useState(initialAuthed);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [tab, setTab] = useState('전체');
  const [query, setQuery] = useState('');
  const [grouped, setGrouped] = useState(false);
  const [edit, setEdit] = useState<Record<string, { status: string; tracking: string }>>({});
  const toast = useToast();

  const load = useCallback(async () => {
    const r = await api<{ orders: Order[] }>('/api/admin/orders');
    if (!r.ok) { if (r.status === 401) setAuthed(false); return; }
    setOrders(r.data.orders);
    const st = await api<{ stats: AdminStats }>('/api/admin/stats');
    if (st.ok) setStats(st.data.stats);
    setEdit(Object.fromEntries(r.data.orders.map((o) => [o.id, { status: o.status, tracking: o.tracking ?? '' }])));
  }, []);
  useEffect(() => { if (authed) load(); }, [authed, load]);

  async function login() {
    const r = await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: pw }) });
    if (!r.ok) return setErr(r.error);
    setErr(''); setPw(''); setAuthed(true);
  }
  async function save(id: string) {
    const r = await api(`/api/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify(edit[id]) });
    if (!r.ok) return toast.show(r.error);
    await load(); toast.show('주문 상태를 저장했어요');
  }

  if (!authed)
    return (
      <><TopBar title="관리자" back="/" /><div className="pad"><div style={{ height: 60 }} />
        <h1 className="title-xl" style={{ fontSize: 24 }}>관리자 확인</h1><p className="sub">운영자 비밀번호를 입력해 주세요.</p>
        <div className="glass card stack" style={{ marginTop: 18 }}>
          <Field label="비밀번호" error={err}><input className={`inp ${err ? 'bad' : ''}`} type="password" value={pw} onChange={(e) => setPw(e.target.value)} {...onEnter(login)} /></Field>
          <button className="btn btn-y" onClick={login}>들어가기</button>
        </div></div></>
    );

  return (
    <>
      <TopBar title="관리자" />
      <div className="pad">
        <div className="sec" style={{ marginTop: 6 }}><div className="sec-h"><h2>한눈에 보기</h2><small>금액 합계는 보여주지 않아요</small></div>
          {stats ? (<>
            <div className="stat-grid">
              <div className="glass stat"><small>전체 펀딩</small><b>{stats.fundings}</b><span>진행 {stats.open} · 마감 {stats.closed}</span></div>
              <div className="glass stat"><small>평균 달성률</small><b>{stats.avgRate}%</b><span>목표 달성 {stats.achieved}개</span></div>
              <div className="glass stat"><small>참여</small><b>{stats.participations}</b><span>인증서 {stats.certificates}장</span></div>
              <div className="glass stat"><small>주문</small><b>{stats.orders}</b><span>처리할 주문 {stats.ordersByStatus['접수']}건</span></div>
            </div>
            <div className="glass card" style={{ marginTop: 10 }}>
              <div className="muted" style={{ marginBottom: 8 }}>주문 상태별</div>
              {ORDER_STATUSES.filter((s) => s !== '배송지대기' || stats.ordersByStatus[s] > 0).map((s) => {
                const n = stats.ordersByStatus[s], max = Math.max(1, ...Object.values(stats.ordersByStatus));
                return <div key={s} className="sbar"><span>{s}</span><i><em style={{ width: `${(n / max) * 100}%` }} /></i><b>{n}</b></div>;
              })}
            </div>
          </>) : <div className="sk" style={{ height: 180 }} />}
        </div>
        <div className="sec"><div className="sec-h"><h2>주문 관리</h2><small>전체 이용자</small></div>
          <p className="muted" style={{ margin: '-4px 4px 10px' }}>대리구매 후 상태를 바꾸면 주최자 화면에 반영돼요.</p>
          {orders && orders.length > 0 && (<>
            <div className="chips">{['전체', ...ORDER_STATUSES.filter((s) => s !== '배송지대기' || orders.some((o) => o.status === s))].map((t) => (
              <button key={t} className={`chip ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>{t} {t === '전체' ? orders.length : orders.filter((o) => o.status === t).length}</button>))}</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input className="inp" style={{ height: 44, flex: 1 }} type="search" value={query} placeholder="주문번호·주최자·받는 사람·상품명" onChange={(e) => setQuery(e.target.value)} />
              <button className={`chip ${grouped ? 'on' : ''}`} style={{ height: 44, flex: 'none' }} onClick={() => setGrouped(!grouped)}>주최자별</button>
            </div>
          </>)}
          {(() => {
            if (orders === null) return <div className="sk" style={{ height: 200, marginTop: 12 }} />;
            if (orders.length === 0) return <div className="glass empty">아직 주문이 없어요.</div>;
            const list = filterAdminOrders(orders, tab, query);
            if (!list.length) return <div className="glass empty" style={{ marginTop: 12 }}>{query ? '검색 결과가 없어요.' : `'${tab}' 상태인 주문이 없어요.`}</div>;
            const card = (o: Order) => (
              <div key={o.id} className="glass card stack aorder">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><div style={{ fontWeight: 700, flex: 1 }}>주문 #{o.order_no} · 상품 {o.order_items.reduce((a, it) => a + (it.qty ?? 1), 0)}개</div><span className={`tag ${o.status === '접수' ? 'y' : ''}`}>{o.status}</span></div>
                <div className="ahost"><span className="orb" style={{ width: 26, height: 26, fontSize: 11 }}>{o.host_name.slice(0, 1)}</span><b>{o.host_name}님</b><span>· {o.funding_name} 펀딩</span></div>
                <div className="order-items">{o.order_items.slice().sort((x, y) => x.sort - y.sort).map((it) => (
                  <div key={it.id} className="oi"><span className="oi-emoji">{it.emoji ?? '🎁'}</span><span className="oi-name">{it.name}{(it.qty ?? 1) > 1 && <> × {it.qty}</>}</span><span className="oi-price">{won(it.price * (it.qty ?? 1))}</span></div>))}</div>
                <div className="muted" style={{ margin: 0 }}>합계 {won(o.total_price)} · 포인트 {pts(o.point_used)}{o.extra_paid ? ` · 추가 ${won(o.extra_paid)}` : ''}</div>
                <div className="muted" style={{ margin: 0 }}>{o.recipient ? <>받는 사람 {o.recipient} · {o.phone}<br />{o.address}</> : <b style={{ color: 'var(--danger)' }}>배송지 미입력</b>}</div>
                <Field label="상태"><select className="inp" value={edit[o.id]?.status ?? o.status} onChange={(e) => setEdit({ ...edit, [o.id]: { ...edit[o.id], status: e.target.value } })}>
                  {/* '배송지대기'는 그 상태인 예전 주문일 때만 보여준다 */}
                  {ORDER_STATUSES.filter((s) => s !== '배송지대기' || o.status === s).map((s) => <option key={s}>{s}</option>)}</select></Field>
                <Field label="송장번호"><input className="inp" value={edit[o.id]?.tracking ?? ''} placeholder="배송중으로 바꿀 때 입력" onChange={(e) => setEdit({ ...edit, [o.id]: { ...edit[o.id], tracking: e.target.value } })} /></Field>
                <button className="btn btn-y" style={{ height: 48 }} onClick={() => save(o.id)}>저장</button>
              </div>
            );
            return grouped
              ? groupByHost(list).map(([h, l]) => (
                <details key={h} className="agroup" open><summary><b>{h}님</b><span>주문 {l.length}건</span></summary>{l.map(card)}</details>))
              : list.map(card);
          })()}
        </div>
        <div style={{ marginTop: 20, textAlign: 'center' }}>
          <button className="linkbtn" onClick={async () => { await api('/api/admin/logout', { method: 'POST' }); setAuthed(false); }}>관리자 나가기</button>
        </div>
      </div>
      {toast.node}
    </>
  );
}
