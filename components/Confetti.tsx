'use client';
import { useEffect, useRef } from 'react';

// 주주 인증서가 나올 때 터지는 폭죽 (외부 라이브러리 없이 canvas로 직접 그림)
const COLORS = ['#FFE27A', '#FFD43B', '#F59E0B', '#FB7185', '#60A5FA', '#34D399', '#A78BFA', '#FFFFFF'];
type P = { x: number; y: number; vx: number; vy: number; w: number; h: number; rot: number; vr: number; color: string; life: number; round: boolean };

export default function Confetti({ burst }: { burst: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = (cv.width = window.innerWidth * dpr), H = (cv.height = window.innerHeight * dpr);
    const ps: P[] = [];
    const shoot = (x: number, y: number, angle: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const a = angle + (Math.random() - 0.5) * 0.9, sp = (9 + Math.random() * 11) * dpr;
        ps.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, w: (6 + Math.random() * 6) * dpr, h: (4 + Math.random() * 6) * dpr,
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, color: COLORS[Math.floor(Math.random() * COLORS.length)], life: 0, round: Math.random() < 0.25 });
      }
    };
    // 왼쪽·오른쪽 아래에서 위로 팡! 그리고 위에서 한 번 더
    shoot(0, H * 0.85, -Math.PI / 3, 70);
    shoot(W, H * 0.85, (-2 * Math.PI) / 3, 70);
    let second = false;
    const t2 = setTimeout(() => { second = true; shoot(W * 0.25, H * 0.3, -Math.PI / 2, 40); shoot(W * 0.75, H * 0.3, -Math.PI / 2, 40); }, 450);
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 16.67, 2); last = now;
      ctx.clearRect(0, 0, W, H);
      for (const p of ps) {
        p.vy += 0.38 * dpr * dt; p.vx *= 0.992; p.vy *= 0.992;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life += dt;
        const alpha = Math.max(0, 1 - Math.max(0, p.life - 110) / 50);
        ctx.save(); ctx.globalAlpha = alpha; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2.2, 0, 6.28); ctx.fill(); } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      for (let i = ps.length - 1; i >= 0; i--) if (ps[i].life > 160 || ps[i].y > H + 40) ps.splice(i, 1);
      if (ps.length || !second) raf = requestAnimationFrame(tick); else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); clearTimeout(t2); ctx.clearRect(0, 0, W, H); };
  }, [burst]);
  return <canvas ref={ref} aria-hidden style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: 60 }} />;
}
