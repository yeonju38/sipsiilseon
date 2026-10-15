import type { NextConfig } from 'next';

// 모든 페이지에 붙이는 보안 헤더
const securityHeaders = [
  // 다른 사이트가 우리 페이지를 화면 안(iframe)에 넣어 속이는 것(클릭재킹)을 막는다
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  // 브라우저가 파일 종류를 멋대로 추측하지 않게 한다
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // 다른 사이트로 이동할 때 우리 주소는 도메인까지만 넘긴다
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // 쓰지 않는 기기 권한은 꺼 둔다
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
