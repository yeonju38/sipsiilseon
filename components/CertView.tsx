'use client';
import { toPng } from 'html-to-image';
import { useRef, useState } from 'react';
import { kstToday, type DesignId } from '@/lib/rules';
import { Certificate, type CertData } from './Certificate';
import Confetti from './Confetti';
import { useToast } from './ui';

export type CertInfo = { name: string; host: string; product: string; design: DesignId; text: string; certNo: number; code?: string; issuedAt: string };

/** 인증서 + 이미지 저장 + 링크 복사 + 폭죽. 발급 직후 화면과 다시 보기 링크(/c/{code})에서 함께 쓴다 */
export default function CertView({ cert, children }: { cert: CertInfo; children?: React.ReactNode }) {
  const [burst, setBurst] = useState(0);
  const certRef = useRef<HTMLDivElement>(null);
  const toast = useToast();
  const data: CertData = { name: cert.name, host: cert.host, product: cert.product, text: cert.text, date: kstToday(new Date(cert.issuedAt)) };
  // 버튼을 보일지는 code로만 정한다. window를 기준으로 하면 서버 화면과 브라우저 화면이 달라져 하이드레이션 오류가 난다
  const hasLink = Boolean(cert.code);
  const linkUrl = () => `${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/c/${cert.code}`;

  async function saveImage() {
    if (!certRef.current) return;
    try {
      const url = await toPng(certRef.current, { pixelRatio: 3.6, cacheBust: true }); // 300x533 → 1080x1919 (인스타 스토리)
      const a = document.createElement('a'); a.href = url; a.download = `십시일선-인증서-${cert.name}.png`; a.click();
    } catch { toast.show('이미지를 만들지 못했어요. 화면을 캡처해 주세요'); }
  }
  const copy = () => navigator.clipboard?.writeText(linkUrl()).then(() => toast.show('인증서 링크를 복사했어요'), () => toast.show('링크를 길게 눌러 복사해 주세요'));

  return (
    <>
      <Confetti burst={burst} />
      <div style={{ display: 'flex', justifyContent: 'center', marginTop: 6 }}>
        <div style={{ boxShadow: '0 24px 40px -20px rgba(0,0,0,.45)', borderRadius: 16 }}><Certificate ref={certRef} design={cert.design} data={data} /></div>
      </div>
      <div className="stack" style={{ marginTop: 20 }}>
        <button className="btn btn-y" onClick={saveImage}>이미지 저장</button>
        {hasLink && <button className="btn btn-g" onClick={copy}>인증서 링크 복사</button>}
        {children}
        <button className="linkbtn" style={{ display: 'block', margin: '0 auto' }} onClick={() => setBurst((n) => n + 1)}>🎉 폭죽 한 번 더</button>
      </div>
      {hasLink && <p className="muted" style={{ margin: '6px 4px 0', textAlign: 'center' }}>링크로 언제든 이 인증서를 다시 볼 수 있어요.</p>}
      {toast.node}
    </>
  );
}
