import 'server-only';
import { amountTone, checkPhrase, fallbackPhrase, type PhraseCtx } from './rules';
import { askGemini } from './gemini';

const MAX_TRIES = 3;
const TIME_LIMIT_MS = 3000;

async function askModel(c: PhraseCtx, signal: AbortSignal): Promise<string> {
  const text = await askGemini({
    signal,
    maxTokens: 200,
    system:
      '생일 펀딩 앱의 "주주 인증서"에 들어갈 재치 있는 한국어 문구를 1개만 만든다. ' +
      '40자 이내, 숫자와 금액은 절대 쓰지 않는다, 참여자 이름이나 상품명을 반드시 넣는다, 따옴표 없이 문구만 출력한다.',
    turns: [
      {
        role: 'user',
        text: `참여자 이름: ${c.name}\n생일 주인공: ${c.host}\n상품명: ${c.product}\n보탠 정도: ${amountTone(c.amount)}`,
      },
    ],
  });
  return text.replace(/^["'“”]+|["'“”]+$/g, '');
}

/** 서비스 루프: 생성 → 검사 → 실패 시 재생성. 3회 또는 3초를 넘기면 기본 문구 */
export async function generatePhrase(c: PhraseCtx): Promise<{ text: string; log: string[] }> {
  const log: string[] = [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIME_LIMIT_MS);
  try {
    for (let i = 1; i <= MAX_TRIES; i++) {
      try {
        const t = await askModel(c, controller.signal);
        const r = checkPhrase(t, c);
        log.push(`${i}회차 "${t}" → ${r.ok ? '통과' : '실패: ' + r.reasons.join(', ')}`);
        if (r.ok) return { text: t, log };
      } catch (e) {
        const msg = (e as Error).name === 'AbortError' ? '3초 초과' : (e as Error).message;
        log.push(`${i}회차 오류: ${msg}`);
        if (msg === 'NO_KEY' || msg === '3초 초과') break;
      }
    }
  } finally {
    clearTimeout(timer);
  }
  const text = fallbackPhrase(c);
  log.push(`기본 문구 사용: "${text}"`);
  return { text, log };
}
