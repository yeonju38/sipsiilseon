import { adminClient } from '@/lib/supabase/admin';
import { currentUser } from '@/lib/supabase/server';
import { askGemini } from '@/lib/gemini';
import {
  BUDGETS, checkRecommendation, mustRecommend, nearPriceNote, pickByRange, priceRangeFromTexts, ruleRecommend, validateChat, won,
  type PriceRange, type RecAnswer, type RecItem, type RecProduct,
} from '@/lib/rules';
import { fail, ok } from '@/lib/http';

const MAX_TRIES = 3;
const TIME_LIMIT_MS = 15000; // 대화라 인증서(3초)보다 더 기다린다 (2026-10-15 Gemini 응답이 4~9초로 느려져 8초 → 15초)
// Vercel 함수가 15초 제한보다 먼저 끊기지 않게 최대 실행 시간을 넉넉히 둔다
export const maxDuration = 30;

// AI 선물 추천 챗봇: 질문 2~3개 → 샘플 상품 중 3개 추천. 로그인한 주최자만 쓸 수 있다
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return fail('로그인이 필요해요', 401);

  const body = await req.json().catch(() => ({}));
  const budget = String(body?.budget ?? '');
  if (!(BUDGETS as readonly string[]).includes(budget)) return fail('예산을 골라 주세요', 422);
  const { turns, error } = validateChat(body?.turns);
  if (error) return fail(error, 422);

  const { data } = await adminClient().from('sample_products').select('id, name, price, band, emoji').order('sort');
  const products = (data ?? []) as (RecProduct & { emoji: string })[];
  if (!products.length) return fail('상품 목록을 불러오지 못했어요', 500);
  const ids = products.map((p) => p.id);
  const force = mustRecommend(turns);
  // 채팅에 "10만원대"처럼 금액대를 말했으면 그 안의 상품만 AI에게 보여 주고, 검사도 한다.
  // 그 금액대 상품이 3개 미만이면 가격이 가장 가까운 3개만 보여 주고 화면에 안내한다
  const said = turns.filter((t) => t.role === 'user').map((t) => t.text);
  const range = priceRangeFromTexts(said);
  const byRange = pickByRange(products, range);
  const rangeIds = byRange ? byRange.products.map((p) => p.id) : null;
  const exact = byRange?.exact ?? true;
  const note = range && !exact ? nearPriceNote(range) : null;

  // 서비스 루프: 생성 → 검사 → 실패 시 재생성. 3회 또는 15초를 넘기면 규칙 기반 추천
  let answer: RecAnswer | null = null;
  const log: string[] = [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIME_LIMIT_MS);
  try {
    for (let i = 1; i <= MAX_TRIES && !answer; i++) {
      try {
        const text = await askGemini({
          signal: controller.signal,
          maxTokens: 800,
          json: true,
          system: systemPrompt(byRange?.products ?? products, budget, force, byRange ? range : null, exact),
          turns,
        });
        const r = checkRecommendation(text, ids, force, rangeIds, exact);
        log.push(`${i}회차 → ${r.ok ? '통과' : '실패: ' + r.reasons.join(', ')}`);
        if (r.ok) answer = r.answer;
      } catch (e) {
        const msg = (e as Error).name === 'AbortError' ? '시간 초과' : (e as Error).message;
        log.push(`${i}회차 오류: ${msg}`);
        // 키 없음·시간 초과·사용량 초과(429)는 다시 해도 소용없으니 바로 규칙 기반으로
        if (msg === 'NO_KEY' || msg === '시간 초과' || msg === 'HTTP_429') break;
      }
    }
  } finally {
    clearTimeout(timer);
  }

  let source: 'ai' | 'rule' = 'ai';
  if (!answer) {
    source = 'rule';
    answer = { type: 'recommend', items: ruleRecommend(products, budget, said) };
  }
  if (answer.type === 'ask') return ok({ type: 'ask', text: answer.text, source, log });
  return ok({ type: 'recommend', items: withProduct(answer.items, products), source, note, log });
}

function systemPrompt(products: RecProduct[], budget: string, force: boolean, range: PriceRange | null, exact: boolean): string {
  const list = products.map((p) => `${p.id}|${p.name}|${p.price}원|${p.band}`).join('\n');
  return [
    '너는 생일 펀딩 앱 "십시일선"의 선물 추천 도우미다. 생일 주인공(사용자)이 친구들에게 받고 싶은 선물 하나를 고르게 돕는다.',
    `사용자가 고른 예산: ${budget}`,
    ...(range && exact
      ? [`사용자가 채팅에서 말한 가격: ${range.max === null ? `${won(range.min)} 이상` : `${won(range.min)} ~ ${won(range.max)}`}. 이 가격 안의 상품만 추천한다.`]
      : []),
    ...(range && !exact
      ? [
          `사용자가 말한 ${range.label} 상품은 목록에 없어서, 가격이 가장 가까운 상품만 아래에 보여 준다.`,
          '이유에 "딱 맞는", "예산에 맞는", "○만원대" 같은 가격이 맞는다는 말을 쓰지 말고, 상품 자체의 장점만 쓴다.',
        ]
      : []),
    '아래 상품 목록(번호|이름|가격|가격대)에 있는 상품만 추천한다. 목록에 없는 상품은 절대 지어내지 않는다.',
    list,
    '관심사, 요즘 필요한 것이나 갖고 싶던 것을 짧게 한 번에 하나씩 물어본다. 질문은 다정한 존댓말 한 문장, 60자 이내.',
    force ? '이번 답은 반드시 추천이다. 더 묻지 않는다.' : '충분히 알았으면 추천해도 된다.',
    '추천은 예산에 맞는 상품을 우선하고, 서로 다른 상품 정확히 3개, 이유는 사용자가 한 말과 연결해 40자 이내 존댓말로 쓴다.',
    '반드시 JSON 하나만 출력한다. 질문이면 {"type":"ask","text":"질문"}',
    '추천이면 {"type":"recommend","items":[{"id":번호,"reason":"이유"},{"id":번호,"reason":"이유"},{"id":번호,"reason":"이유"}]}',
  ].join('\n');
}

// 화면에 보여 줄 상품명·가격·이모지를 붙인다 (가격은 DB 값)
function withProduct(items: RecItem[], products: (RecProduct & { emoji: string })[]) {
  return items.map((it) => {
    const p = products.find((x) => x.id === it.id)!;
    return { id: p.id, name: p.name, price: p.price, emoji: p.emoji, reason: it.reason };
  });
}
