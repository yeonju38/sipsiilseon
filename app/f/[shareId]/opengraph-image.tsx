import { ImageResponse } from 'next/og';
import { loadPublicFunding } from '@/lib/public-funding';
import { daysBetween, kstToday } from '@/lib/rules';

// 공유 링크 미리보기 이미지 (1200x630). 금액은 넣지 않고 달성률·참여자 수·D-day만 보여준다
export const alt = '십시일선 생일 펀딩';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** 미리보기 이미지에 쓸 한글 글꼴 (필요한 글자만 받아온다. 실패하면 기본 글꼴) */
async function koreanFont(text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@700&text=${encodeURIComponent(text)}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;
  const v = await loadPublicFunding(shareId).catch(() => null);

  const host = v ? `${v.hostName}님의 생일 펀딩` : '생일 펀딩';
  const product = v?.productName ?? '십시일선';
  const rate = v?.rate ?? 0;
  const left = v ? daysBetween(kstToday(), v.deadline) : 0;
  const status = !v ? '함께 보태는 생일 선물' : v.status === '마감' ? '펀딩 마감' : left <= 0 ? '오늘 마감' : `D-${left}`;
  const people = v ? `${v.participants.length}명 참여` : '';
  const rateText = `${rate}%`;
  const font = await koreanFont(`${host}${product}${status}${people}${rateText}모였어요십시일선소액으로함께선물해요데모`);

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: 'linear-gradient(135deg,#FFF4CC 0%,#FBF8EE 55%,#FBF8EE 100%)', padding: 64, fontFamily: 'NotoKR', color: '#2A2618' }}>
        <div style={{ width: 380, height: 502, borderRadius: 40, background: '#FFFFFF', border: '2px solid #EAE4D2', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: '0 30px 60px -30px rgba(117,96,10,.45)' }}>
          {v?.imageUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={v.imageUrl} width={380} height={502} style={{ objectFit: 'cover' }} alt="" />
            : (
              // 이모지는 외부 CDN이 필요해서 쓰지 않고, 선물 상자를 도형으로 그린다
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ width: 230, height: 56, borderRadius: 14, background: '#E6CC6B', display: 'flex', justifyContent: 'center' }}><div style={{ width: 40, height: 56, background: '#75600A', display: 'flex' }} /></div>
                <div style={{ width: 200, height: 160, marginTop: 8, borderRadius: 14, background: '#FFE27A', display: 'flex', justifyContent: 'center' }}><div style={{ width: 40, height: 160, background: '#75600A', display: 'flex' }} /></div>
              </div>
            )}
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', marginLeft: 56, justifyContent: 'center' }}>
          <div style={{ fontSize: 34, color: '#75600A', display: 'flex' }}>{host}</div>
          <div style={{ fontSize: 64, lineHeight: 1.15, marginTop: 14, display: 'flex' }}>{product.length > 22 ? product.slice(0, 21) + '…' : product}</div>
          <div style={{ display: 'flex', alignItems: 'baseline', marginTop: 40 }}>
            <div style={{ fontSize: 88, display: 'flex' }}>{rateText}</div>
            <div style={{ fontSize: 34, marginLeft: 14, color: '#6E6853', display: 'flex' }}>모였어요</div>
          </div>
          <div style={{ width: '100%', height: 30, borderRadius: 999, background: '#EAE4D2', marginTop: 12, display: 'flex' }}>
            <div style={{ width: `${Math.min(100, rate)}%`, height: 30, borderRadius: 999, background: 'linear-gradient(180deg,#FFF4CC,#FFE27A 55%,#E6CC6B)', display: 'flex' }} />
          </div>
          <div style={{ display: 'flex', marginTop: 28, fontSize: 30 }}>
            <div style={{ padding: '8px 22px', borderRadius: 999, background: '#FFE27A', color: '#4E3B1A', display: 'flex' }}>{status}</div>
            {people && <div style={{ padding: '8px 22px', borderRadius: 999, background: '#F1EBD6', color: '#6E6853', marginLeft: 12, display: 'flex' }}>{people}</div>}
          </div>
          <div style={{ marginTop: 'auto', fontSize: 26, color: '#6E6853', display: 'flex' }}>십시일선 · 소액으로 함께 선물해요 (데모)</div>
        </div>
      </div>
    ),
    { ...size, fonts: font ? [{ name: 'NotoKR', data: font, weight: 700, style: 'normal' }] : undefined },
  );
}
