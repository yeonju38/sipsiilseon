'use client';
import { forwardRef } from 'react';
import type { DesignId } from '@/lib/rules';

// 인증서 번호는 앱 전체에서 이어 붙는 번호라 헷갈려서 화면에 보여주지 않는다 (DB에는 남아 있음)
export type CertData = { name: string; host: string; product: string; text: string; date: string };

const CONFETTI = ['#ff6b8b', '#ffd43b', '#4dabf7', '#69db7c', '#b197fc', '#ffa94d'];

/** 9:16 주주 인증서 (300x533). 금액은 어떤 디자인에도 넣지 않는다 */
export const Certificate = forwardRef<HTMLDivElement, { design: DesignId; data: CertData }>(function Certificate({ design, data }, ref) {
  const body = (gold = false) => (
    <>
      <div className={`c-name ${gold ? 'gold' : ''}`}>{data.name}</div>
      <div className="c-line">{data.host}님의 {data.product}</div>
      <div className="c-line" style={{ marginTop: 2 }}>십시일선 주주임을 인증합니다</div>
      <div className="c-quote">“{data.text}”</div>
      <div className="c-meta">발행일 {data.date}</div>
    </>
  );

  if (design === 'pink')
    return (
      <div ref={ref} className="cert d-pink">
        <span className="curl" style={{ top: 20, left: 24 }}>❦</span>
        <span className="curl" style={{ top: 20, right: 24, transform: 'scaleX(-1)' }}>❦</span>
        <span className="curl" style={{ bottom: 20, left: 24, transform: 'scaleY(-1)' }}>❦</span>
        <span className="curl" style={{ bottom: 20, right: 24, transform: 'scale(-1)' }}>❦</span>
        <div className="medal">선</div>
        <div className="c-title">주주 인증서</div>
        {body()}
      </div>
    );
  if (design === 'modern')
    return (
      <div ref={ref} className="cert d-modern">
        <div className="big">CERTI<br />FICATE</div>
        <div className="bigsub">주주 인증서</div>
        <div className="bar" />
        {body()}
        <div className="gm" />
        <div className="seal">십시<br />일선</div>
      </div>
    );
  if (design === 'kids')
    return (
      <div ref={ref} className="cert d-kids">
        <div className="bear">🐻</div>
        <div className="c-title">짱 보탰상</div>
        {body()}
      </div>
    );
  if (design === 'charm')
    return (
      <div ref={ref} className="cert d-charm">
        {Array.from({ length: 18 }, (_, i) => (
          <span key={i} className="cf" style={{ left: ((i * 53) % 280) + 8, top: ((i * 97) % 510) + 10, background: CONFETTI[i % 6], transform: `rotate(${(i * 37) % 180}deg)` }} />
        ))}
        <div className="char"><i /><i /></div>
        <div className="c-title">행운의 주주 카드</div>
        {body()}
        <div className="stamp">인증<br />完</div>
      </div>
    );
  return (
    <div ref={ref} className="cert d-black">
      <div className="eng">SHAREHOLDER</div>
      <div className="c-title gold" style={{ fontSize: 30 }}>주주 인증서</div>
      {body(true)}
    </div>
  );
});
