import type { Metadata } from 'next';
import JoinFlow from '@/components/JoinFlow';
import { loadPublicFunding } from '@/lib/public-funding';

// 카카오톡·인스타에 링크를 붙였을 때 보이는 제목·설명 (금액 없이 달성률과 참여자 수만)
export async function generateMetadata({ params }: { params: Promise<{ shareId: string }> }): Promise<Metadata> {
  const { shareId } = await params;
  const v = await loadPublicFunding(shareId).catch(() => null);
  if (!v) return { title: '십시일선 · 생일 펀딩' };
  const title = `${v.hostName}님의 생일 펀딩 · ${v.productName}`;
  const description = v.status === '마감'
    ? `${v.participants.length}명이 함께한 펀딩이 마감됐어요.`
    : `지금 ${v.rate}% 모였어요 · ${v.participants.length}명 참여 중. 소액으로 함께 선물해요.`;
  return { title, description, openGraph: { title, description, type: 'website', siteName: '십시일선' }, twitter: { card: 'summary_large_image', title, description } };
}

export default async function JoinPage({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;
  return <JoinFlow shareId={shareId} />;
}
