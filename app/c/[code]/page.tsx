import type { Metadata } from 'next';
import Link from 'next/link';
import CertView from '@/components/CertView';
import { TopBar } from '@/components/ui';
import { loadCertificate } from '@/lib/certificate';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  const c = await loadCertificate(code).catch(() => null);
  if (!c) return { title: '십시일선 · 주주 인증서' };
  const title = `${c.name}님의 주주 인증서 · ${c.host}님의 ${c.product}`;
  return { title, description: c.text, openGraph: { title, description: c.text, siteName: '십시일선' } };
}

// 인증서 다시 보기 (로그인 없이 링크만으로 열림)
export default async function CertPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const c = await loadCertificate(code).catch(() => null);
  if (!c)
    return (
      <><TopBar title="주주 인증서" /><div className="pad" style={{ textAlign: 'center' }}>
        <div style={{ height: 110 }} /><div style={{ fontSize: 56 }}>🔍</div>
        <h1 className="title-xl" style={{ fontSize: 24 }}>인증서를 찾을 수 없어요</h1>
        <p className="sub">링크 주소가 맞는지 다시 확인해 주세요.</p></div></>
    );
  return (
    <><TopBar title="주주 인증서" /><div className="pad">
      <CertView cert={c}>
        <Link className="btn btn-g" href={`/f/${c.shareId}`}>펀딩 보러 가기</Link>
      </CertView>
    </div></>
  );
}
