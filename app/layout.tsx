import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  // 미리보기 이미지 주소를 절대 주소로 만들기 위한 기준 (배포 후 Vercel 주소로)
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: '십시일선 · 생일 펀딩',
  description: '지인들이 소액씩 보태서, 생일에 진짜 갖고 싶던 선물 하나를 받는 생일 펀딩 앱 (데모)',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#FBF8EE' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* 인증서 디자인용 글꼴 */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@700;800&family=Nanum+Pen+Script&display=swap" rel="stylesheet" />
      </head>
      <body><main className="shell">{children}</main></body>
    </html>
  );
}
