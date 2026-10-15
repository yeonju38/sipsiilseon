'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';

export function TopBar({ title, back, onBack }: { title: string; back?: string; onBack?: () => void }) {
  const hasBack = Boolean(back || onBack);
  return (
    <div className={`topbar ${hasBack ? '' : 'noback'}`}>
      {back && <Link className="backbtn" href={back} aria-label="뒤로">‹</Link>}
      {onBack && !back && <button className="backbtn" onClick={onBack} aria-label="뒤로">‹</button>}
      <h1>{title}</h1>
    </div>
  );
}

export function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <div>
      <label className="field">
        <span>{label}{required && <em>*</em>}</span>
        {children}
      </label>
      {error && <div className="err" role="alert">{error}</div>}
    </div>
  );
}

export function Gauge({ rate, side }: { rate: number; side: string }) {
  return (
    <div className="gauge-wrap">
      <div className="gauge-top"><b>{rate >= 100 ? `${rate}% 달성!` : `${rate}%`}</b><span>{side}</span></div>
      <div className="gauge" role="progressbar" aria-valuenow={rate} aria-valuemin={0} aria-valuemax={100}>
        <div className="fill" style={{ width: `${Math.min(rate, 100)}%` }} />
      </div>
    </div>
  );
}

export function ProductVisual({ name, imageUrl, emoji }: { name: string; imageUrl?: string | null; emoji?: string }) {
  if (imageUrl)
    return <div className="pv"><div className="pv-card">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={imageUrl} alt={name} /></div></div>;
  if (name.includes('이북리더기'))
    return (
      <div className="pv">
        <div className="ereader" style={{ transform: 'rotateX(9deg) rotateY(-18deg) rotateZ(2deg)', boxShadow: '26px 30px 46px -22px rgba(60,40,0,.55), inset 0 1px 0 rgba(255,255,255,.25)' }}>
          <div className="scr">{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</div>
        </div>
      </div>
    );
  return <div className="pv"><div className="pv-card">{emoji ?? '🎁'}</div></div>;
}

export function Busy({ text, sub }: { text: string; sub?: string }) {
  return <div className="center-dim"><div><div className="spin" /><b>{text}</b>{sub && <p className="muted">{sub}</p>}</div></div>;
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2300);
  }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const node = msg ? <div className="toast" role="status">{msg}</div> : null;
  return { show, node };
}

/** 입력칸에서 Enter를 누르면 실행 (한글 조합 중 Enter는 무시해서 두 번 실행되지 않게) */
export function onEnter(fn: () => void) {
  return { onKeyDown: (e: ReactKeyboardEvent) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); fn(); } } };
}

export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  // PC: Esc로 닫기
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="dim" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">{children}</div>
    </div>
  );
}

export function dday(deadline: string, today: string): string {
  const n = Math.round((Date.parse(deadline + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000);
  return n === 0 ? '오늘 마감' : n > 0 ? `D-${n}` : '기한 지남';
}
