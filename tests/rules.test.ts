// 기획서 규칙을 테스트로 고정 (npm test)
import { describe, expect, it } from 'vitest';
import {
  achievementRate, addDays, adminStats, filterAdminOrders, groupByHost, cartSummary, clampQty, validateCart, amountLabel, checkPhrase, computeOrder, fallbackPhrase, hasKeyDeep,
  toPublicView, validateAddress, validateAmount, validateFunding, validateLoginId, loginIdToEmail, parseShareCode, adminLoginWait, recordAdminFail, ADMIN_LOGIN_WINDOW_MS,
  validateChat, mustRecommend, checkRecommendation, ruleRecommend, CHAT_MSG_MAX, CHAT_MAX_TURNS,
  priceRangeFromTexts, pickByRange, nearPriceNote,
} from '@/lib/rules';

const funding = { product_name: '이북리더기', price: 150000, image_url: null, deadline: '2026-10-30', status: '진행중' as const, share_id: 'abc' };
const parts = [
  { name: '민지', amount: 30000, message: '축하해', is_public: true },
  { name: '서연', amount: 70000, message: '비밀 메시지', is_public: false },
  { name: '도윤', amount: 10000, message: null, is_public: true },
];

describe('규칙 2: 참여 금액은 외부에 보이지 않는다', () => {
  const v = toPublicView(funding, parts, '연주');
  it('공개 응답 어디에도 amount/total 키가 없다', () => {
    expect(hasKeyDeep(v, ['amount', 'total'])).toBe(false);
  });
  it('공개 응답 어디에도 개별 금액 값이 없다', () => {
    const json = JSON.stringify(v);
    for (const p of parts) expect(json).not.toContain(String(p.amount));
  });
  it('비공개 메시지는 외부에 나가지 않는다', () => {
    expect(JSON.stringify(v)).not.toContain('비밀 메시지');
    expect(v.messages).toEqual([{ name: '민지', message: '축하해' }]);
  });
  it('참여자 이름은 보인다', () => {
    expect(v.participants.map((p) => p.name)).toEqual(['민지', '서연', '도윤']);
  });
});

describe('규칙 3: 목표를 넘어도 달성률이 계속 오른다', () => {
  it('120%까지 계산된다', () => {
    expect(achievementRate(180000, 150000)).toBe(120);
  });
});

describe('규칙 4: 포인트로 상품 구매 (부족하면 추가 결제, 남으면 이월)', () => {
  it('부족하면 차액만 추가 결제', () => {
    expect(computeOrder(110000, 150000)).toEqual({ used: 110000, extra: 40000, left: 0 });
  });
  it('남으면 이월', () => {
    expect(computeOrder(110000, 34000)).toEqual({ used: 34000, extra: 0, left: 76000 });
  });
  it('포인트 0원이면 추가 결제만으로 구매', () => {
    expect(computeOrder(0, 18500)).toEqual({ used: 0, extra: 18500, left: 0 });
  });
});

describe('1단계 완성 기준: 펀딩 개설 검증', () => {
  const today = '2026-10-13';
  it('상품명 없이 저장하면 에러', () => {
    expect(validateFunding({ productName: '', price: '150000', deadline: addDays(today, 7) }, today).productName).toBe('상품명을 입력해 주세요');
  });
  it('가격이 숫자가 아니면 에러', () => {
    expect(validateFunding({ productName: 'a', price: '십오만', deadline: addDays(today, 7) }, today).price).toBeDefined();
  });
  it('마감일은 내일 ~ 30일', () => {
    expect(validateFunding({ productName: 'a', price: '1', deadline: today }, today).deadline).toBeDefined();
    expect(validateFunding({ productName: 'a', price: '1', deadline: addDays(today, 31) }, today).deadline).toBeDefined();
    expect(validateFunding({ productName: 'a', price: '1', deadline: addDays(today, 30) }, today)).toEqual({});
  });
});

describe('결제 금액: 1회 1,000 ~ 100,000원, 숫자만', () => {
  it.each([['999', false], ['1000', true], ['100000', true], ['100001', false], ['abc', false], ['', false], ['50,000', true]])('%s → %s', (raw, valid) => {
    expect(validateAmount(raw) === null).toBe(valid);
  });
});

describe('배송지 검증', () => {
  it('빈 값은 각각 에러', () => {
    expect(Object.keys(validateAddress({}))).toEqual(['recipient', 'phone', 'address']);
  });
  it('정상 입력은 통과', () => {
    expect(validateAddress({ recipient: '연주', phone: '010-1234-5678', address: '서울' })).toEqual({});
  });
});

describe('주최자 아이디: 영문 소문자+숫자 4~20자', () => {
  it('빈 값, 길이, 허용하지 않는 글자는 에러', () => {
    expect(validateLoginId('  ')).not.toBeNull();
    expect(validateLoginId('abc')).not.toBeNull();
    expect(validateLoginId('a'.repeat(21))).not.toBeNull();
    expect(validateLoginId('yeon_ju')).not.toBeNull();
    expect(validateLoginId('연주1234')).not.toBeNull();
    expect(validateLoginId('a@b.com')).not.toBeNull();
  });
  it('정상 아이디는 통과하고, 대문자는 소문자로 맞춘다', () => {
    expect(validateLoginId('yeonju02')).toBeNull();
    expect(validateLoginId(' YeonJu02 ')).toBeNull();
    expect(loginIdToEmail(' YeonJu02 ')).toBe('yeonju02@sipsiilseon.app');
  });
});

describe('관리자 로그인 시도 제한: 10분 안에 5번 틀리면 막기', () => {
  it('4번까지는 막지 않고, 5번째 실패부터 막는다', () => {
    let a; const t0 = 1_000_000;
    for (let i = 0; i < 4; i++) a = recordAdminFail(a, t0 + i * 1000);
    expect(adminLoginWait(a, t0 + 5000)).toBe(0);
    a = recordAdminFail(a, t0 + 5000);
    expect(adminLoginWait(a, t0 + 6000)).toBeGreaterThan(0);
  });
  it('첫 실패부터 10분이 지나면 다시 시도할 수 있고, 실패 횟수도 새로 센다', () => {
    let a; const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) a = recordAdminFail(a, t0);
    expect(adminLoginWait(a, t0 + ADMIN_LOGIN_WINDOW_MS)).toBe(0);
    expect(recordAdminFail(a, t0 + ADMIN_LOGIN_WINDOW_MS).fails).toBe(1);
  });
});

describe('첫 화면: 공유 링크·코드로 참여 화면 찾기', () => {
  it('8자리 코드나 링크 전체에서 코드를 꺼낸다', () => {
    expect(parseShareCode(' Ab3_x-9Z ')).toBe('Ab3_x-9Z');
    expect(parseShareCode('http://localhost:3000/f/Ab3_x-9Z')).toBe('Ab3_x-9Z');
    expect(parseShareCode('친구가 보낸 링크 https://sipsiilseon.vercel.app/f/Ab3_x-9Z?from=kakao')).toBe('Ab3_x-9Z');
  });
  it('형식이 맞지 않으면 null', () => {
    expect(parseShareCode('')).toBeNull();
    expect(parseShareCode('abc')).toBeNull();
    expect(parseShareCode('Ab3_x-9Z1')).toBeNull();
    expect(parseShareCode('https://sipsiilseon.vercel.app/f/Ab3_x-9Z1')).toBeNull();
  });
});

describe('참여 버튼 문구', () => {
  it('상품과 상관없이 같은 문구', () => {
    expect(amountLabel(10000, '이북리더기')).toBe('1만원으로 이북리더기 리본 달아주기');
    expect(amountLabel(10000, '에어팟 프로 2')).toBe('1만원으로 에어팟 프로 2 리본 달아주기');
    expect(amountLabel(50000, '이북리더기')).toBe('5만원으로 이북리더기 주주 되기');
  });
});

describe('서비스 루프: 인증서 문구 검사', () => {
  const c = { name: '민지', product: '이북리더기', host: '연주', amount: 30000 };
  it('금액 숫자가 들어가면 실패', () => {
    expect(checkPhrase('민지님이 30,000원으로 주주가 됐어요', c).ok).toBe(false);
    expect(checkPhrase('민지님 3만 보탬', c).ok).toBe(false);
  });
  it('40자를 넘으면 실패', () => {
    expect(checkPhrase('민지'.repeat(25), c).ok).toBe(false);
  });
  it('이름·상품명이 없으면 실패', () => {
    expect(checkPhrase('작은 마음이 모여 큰 선물이 되었어요', c).ok).toBe(false);
  });
  it('조건을 지키면 통과', () => {
    expect(checkPhrase('이북리더기의 전원 버튼은 민지님이 샀다!', c).ok).toBe(true);
  });
  it('기본 문구에는 금액이 없다', () => {
    for (let i = 0; i < 10; i++) expect(fallbackPhrase(c, () => i / 10)).not.toMatch(/\d/);
  });
});

describe('장바구니: 합계(가격×수량)로 한 번에 계산', () => {
  it('합계가 포인트보다 크면 차액을 한 번만 결제한다', () => {
    expect(cartSummary(110000, [{ price: 34000, qty: 1 }, { price: 150000, qty: 1 }])).toEqual({ count: 2, total: 184000, used: 110000, extra: 74000, left: 0 });
  });
  it('수량을 곱해서 계산하고, 남으면 이월된다', () => {
    expect(cartSummary(110000, [{ price: 18500, qty: 2 }, { price: 13500, qty: 3 }])).toEqual({ count: 5, total: 77500, used: 77500, extra: 0, left: 32500 });
  });
  it('빈 장바구니는 합계 0', () => {
    expect(cartSummary(5000, [])).toEqual({ count: 0, total: 0, used: 0, extra: 0, left: 5000 });
  });
  it('수량은 1~10으로 맞춘다', () => {
    expect(clampQty(0)).toBe(1); expect(clampQty(11)).toBe(10); expect(clampQty(3)).toBe(3);
  });
  it('장바구니 검사: 같은 상품은 수량을 합치고, 범위를 벗어나면 막는다', () => {
    expect(validateCart([{ id: 1, qty: 2 }, { id: '1', qty: 1 }, { id: 'target' }])).toEqual({ lines: [{ id: 1, qty: 3 }, { id: 'target', qty: 1 }], error: null });
    expect(validateCart([]).error).not.toBeNull();
    expect(validateCart(undefined).error).not.toBeNull();
    expect(validateCart([{ id: 1, qty: 0 }]).error).not.toBeNull();
    expect(validateCart([{ id: 1, qty: 11 }]).error).not.toBeNull();
    expect(validateCart([{ id: 1, qty: 6 }, { id: 1, qty: 5 }]).error).not.toBeNull();
    expect(validateCart([{ id: 'abc', qty: 1 }]).error).not.toBeNull();
    expect(validateCart(Array.from({ length: 11 }, (_, i) => ({ id: i + 1, qty: 1 }))).error).not.toBeNull();
  });
});

describe('관리자 통계', () => {
  it('펀딩·참여·주문 개수와 평균 달성률을 계산하고 금액 합계는 내지 않는다', () => {
    const s = adminStats({
      fundings: [{ id: 'a', price: 100000, status: '마감' }, { id: 'b', price: 50000, status: '진행중' }],
      participations: [{ funding_id: 'a', amount: 120000 }, { funding_id: 'b', amount: 10000 }, { funding_id: 'b', amount: 5000 }],
      orders: [{ status: '접수' }, { status: '배송중' }, { status: '접수' }],
      certificates: 2,
    });
    expect(s).toMatchObject({ fundings: 2, open: 1, closed: 1, avgRate: 75, achieved: 1, participations: 3, certificates: 2, orders: 3 });
    expect(s.ordersByStatus).toEqual({ 접수: 2, 주문완료: 0, 배송중: 1, 배송완료: 0 });
    expect(hasKeyDeep(s, ['amount', 'total'])).toBe(false);
  });
  it('펀딩이 없으면 0', () => {
    expect(adminStats({ fundings: [], participations: [], orders: [], certificates: 0 }).avgRate).toBe(0);
  });
});

describe('관리자 주문 나눠 보기', () => {
  const os = [
    { order_no: 1, status: '접수', host_name: '연주', funding_name: '이북리더기', recipient: '김연주', order_items: [{ name: '이북리더기' }] },
    { order_no: 2, status: '배송중', host_name: '민수', funding_name: '다이슨 에어랩', recipient: '김민수', order_items: [{ name: '다이슨 에어랩 i.d.' }] },
    { order_no: 3, status: '접수', host_name: '지아', funding_name: '스탠리 텀블러', recipient: '박지아', order_items: [{ name: '스탠리 퀜처 텀블러' }, { name: '이솝 핸드 밤' }] },
    { order_no: 4, status: '접수', host_name: '연주', funding_name: '이북리더기', recipient: '김연주', order_items: [{ name: '널담 뚱카롱' }] },
  ];
  it('상태 탭으로 거른다', () => {
    expect(filterAdminOrders(os, '접수', '').map((o) => o.order_no)).toEqual([1, 3, 4]);
    expect(filterAdminOrders(os, '전체', '').length).toBe(4);
  });
  it('주최자·받는 사람·상품명·주문번호로 검색한다', () => {
    expect(filterAdminOrders(os, '전체', '지아').map((o) => o.order_no)).toEqual([3]);
    expect(filterAdminOrders(os, '전체', '핸드 밤').map((o) => o.order_no)).toEqual([3]);
    expect(filterAdminOrders(os, '전체', '#2').map((o) => o.order_no)).toEqual([2]);
    expect(filterAdminOrders(os, '접수', '민수')).toEqual([]);
  });
  it('주최자별로 묶는다', () => {
    expect(groupByHost(os).map(([h, l]) => [h, l.length])).toEqual([['연주', 2], ['민수', 1], ['지아', 1]]);
  });
});

describe('선물 추천 챗봇', () => {
  const u = (text: string) => ({ role: 'user', text });
  const m = (text: string) => ({ role: 'model', text });
  const products = [
    { id: 1, name: '탬버린즈 미니 퍼퓸 핸드크림', price: 18500, band: '1만원대' },
    { id: 2, name: '널담 뚱카롱 8구', price: 13500, band: '1만원대' },
    { id: 3, name: '스탠리 퀜처 텀블러 887ml', price: 44100, band: '4만원대' },
    { id: 4, name: '이솝 핸드 밤', price: 42000, band: '4만원대' },
    { id: 5, name: '조선호텔 애플망고 케이크', price: 42000, band: '4만원대' },
    { id: 6, name: '이북리더기', price: 150000, band: '10만원대 이상' },
  ];
  const ids = products.map((p) => p.id);

  it('대화는 사용자로 시작·끝나고 번갈아 와야 한다', () => {
    expect(validateChat([u('예산: 4만원대')]).error).toBeNull();
    expect(validateChat([u('a'), m('b'), u('c')]).error).toBeNull();
    expect(validateChat([]).error).not.toBeNull();
    expect(validateChat([m('b')]).error).not.toBeNull();
    expect(validateChat([u('a'), u('b')]).error).not.toBeNull();
    expect(validateChat([u('a'), m('b')]).error).not.toBeNull();
    expect(validateChat([u('  ')]).error).not.toBeNull();
  });
  it('메시지 글자 수와 대화 횟수를 제한한다', () => {
    expect(validateChat([u('가'.repeat(CHAT_MSG_MAX))]).error).toBeNull();
    expect(validateChat([u('가'.repeat(CHAT_MSG_MAX + 1))]).error).not.toBeNull();
    const many = (n: number) => Array.from({ length: n * 2 - 1 }, (_, i) => (i % 2 ? m('질문') : u('답')));
    expect(validateChat(many(CHAT_MAX_TURNS)).error).toBeNull();
    expect(validateChat(many(CHAT_MAX_TURNS + 1)).error).not.toBeNull();
  });
  it('사용자가 3번 말하면 반드시 추천할 차례다', () => {
    expect(mustRecommend([u('a'), m('b'), u('c')] as never)).toBe(false);
    expect(mustRecommend([u('a'), m('b'), u('c'), m('d'), u('e')] as never)).toBe(true);
  });
  it('AI 추천: 목록 안의 서로 다른 상품 3개 + 이유면 통과', () => {
    const t = JSON.stringify({ type: 'recommend', items: [{ id: 1, reason: '향' }, { id: 3, reason: '커피' }, { id: 6, reason: '책' }] });
    const r = checkRecommendation(t, ids, false);
    expect(r.ok).toBe(true);
  });
  it('AI 추천: 지어낸 상품·중복·개수 오류·JSON 아님은 실패', () => {
    const rec = (items: unknown[]) => JSON.stringify({ type: 'recommend', items });
    expect(checkRecommendation(rec([{ id: 1, reason: 'a' }, { id: 99, reason: 'b' }, { id: 3, reason: 'c' }]), ids, false).ok).toBe(false);
    expect(checkRecommendation(rec([{ id: 1, reason: 'a' }, { id: 1, reason: 'b' }, { id: 3, reason: 'c' }]), ids, false).ok).toBe(false);
    expect(checkRecommendation(rec([{ id: 1, reason: 'a' }, { id: 3, reason: 'c' }]), ids, false).ok).toBe(false);
    expect(checkRecommendation(rec([{ id: 1, reason: '' }, { id: 2, reason: 'b' }, { id: 3, reason: 'c' }]), ids, false).ok).toBe(false);
    expect(checkRecommendation('추천합니다: 이북리더기', ids, false).ok).toBe(false);
  });
  it('AI 질문: 추천할 차례에 질문하면 실패', () => {
    const q = JSON.stringify({ type: 'ask', text: '요즘 관심사가 뭐예요?' });
    expect(checkRecommendation(q, ids, false).ok).toBe(true);
    expect(checkRecommendation(q, ids, true).ok).toBe(false);
  });
  it('규칙 기반 추천: 관심사 키워드가 맞는 상품을 먼저, 그다음 예산에 가까운 상품', () => {
    const r = ruleRecommend(products, '4만원대', ['향 좋은 거']);
    expect(r).toHaveLength(3);
    expect(r[0].id).toBe(4); // 4만원대 + 향 (이솝 핸드 밤)
    expect(r[1].id).toBe(1); // 향 (1만원대)
    expect(r[2].id).toBe(3); // 4만원대 인기순
    expect(new Set(r.map((x) => x.id)).size).toBe(3);
  });
  it('규칙 기반 추천: 키워드가 없으면 예산대 인기순, 예산 상관없음이면 인기순', () => {
    expect(ruleRecommend(products, '4만원대', ['잘 모르겠어']).map((x) => x.id)).toEqual([3, 4, 5]);
    expect(ruleRecommend(products, '상관없음', ['몰라']).map((x) => x.id)).toEqual([1, 2, 3]);
  });

  // 2026-10-15: "10만원대로 추천해줘"라고 했는데 50만원대 다이슨이 추천된 문제
  it('채팅에 적은 금액대를 가격 범위로 읽는다 (마지막 말 기준)', () => {
    const r = (t: string[]) => {
      const x = priceRangeFromTexts(t);
      return x && { min: x.min, max: x.max };
    };
    expect(r(['10만원대로 추천해줘'])).toEqual({ min: 100000, max: 199999 });
    expect(r(['5만 원대'])).toEqual({ min: 50000, max: 59999 });
    expect(r(['예산은 6~9만원대로 생각해요'])).toEqual({ min: 60000, max: 99999 });
    expect(r(['20만원대'])).toEqual({ min: 200000, max: 299999 });
    expect(r(['100만원대'])).toEqual({ min: 1000000, max: 1999999 });
    expect(r(['예산은 10만원대 이상으로 생각해요'])).toEqual({ min: 100000, max: null });
    expect(r(['예산은 10만원대 이상으로 생각해요', '향 좋은 거', '10만원대로 추천해줘'])).toEqual({ min: 100000, max: 199999 });
    expect(r(['예산은 상관없어요', '아무거나'])).toBeNull();
    // 화면 안내용 이름
    expect(priceRangeFromTexts(['20만 원대로 보여줘'])?.label).toBe('20만원대');
    expect(priceRangeFromTexts(['예산은 6~9만원대로'])?.label).toBe('6~9만원대');
    expect(nearPriceNote(priceRangeFromTexts(['30만원대'])!)).toBe('30만원대 상품이 없어 가까운 가격으로 골랐어요');
  });
  it('금액대 상품이 3개 이상이면 그 안에서, 3개 미만이면 가격이 가장 가까운 3개를 고른다', () => {
    const many = [
      { id: 33, price: 117000 }, { id: 34, price: 474050 }, { id: 35, price: 539100 },
      { id: 36, price: 105000 }, { id: 37, price: 158000 }, { id: 38, price: 416550 },
    ];
    const ids10 = pickByRange(many, priceRangeFromTexts(['10만원대']));
    expect(ids10?.exact).toBe(true);
    expect(ids10?.products.map((p) => p.id)).toEqual([33, 36, 37]);
    // 20만원대(20만~29만 9,999원)는 0개 → 가까운 순: 158,000(4.2만 차이) · 117,000(8.3만) · 105,000(9.5만). 416,550은 11.7만 차이
    const ids20 = pickByRange(many, priceRangeFromTexts(['20만원대']));
    expect(ids20?.exact).toBe(false);
    expect(ids20?.products.map((p) => p.id)).toEqual([37, 33, 36]);
    // 30만원대(30만~39만 9,999원)는 0개 → 416,550(1.7만 차이) · 474,050(7.4만) · 539,100(13.9만). 158,000은 14.2만 차이
    expect(pickByRange(many, priceRangeFromTexts(['30만원대']))?.products.map((p) => p.id)).toEqual([38, 34, 35]);
    expect(pickByRange(many, null)).toBeNull();
  });
  it('AI 추천: 말한 금액대 밖의 상품이 있으면 실패', () => {
    const rec = (a: number, b: number, c: number) =>
      JSON.stringify({ type: 'recommend', items: [{ id: a, reason: 'a' }, { id: b, reason: 'b' }, { id: c, reason: 'c' }] });
    expect(checkRecommendation(rec(3, 4, 5), ids, false, [3, 4, 5]).ok).toBe(true);
    expect(checkRecommendation(rec(3, 4, 6), ids, false, [3, 4, 5]).ok).toBe(false);
    expect(checkRecommendation(rec(3, 4, 6), ids, false, null).ok).toBe(true);
  });
  it('AI 추천: 가까운 가격으로 골랐는데 이유에 "딱 맞는"·"○만원대" 같은 말을 쓰면 실패', () => {
    const rec = (reason: string) =>
      JSON.stringify({ type: 'recommend', items: [{ id: 3, reason }, { id: 4, reason: '향이 좋아요' }, { id: 5, reason: '달콤해요' }] });
    expect(checkRecommendation(rec('30만원대 예산에 딱 맞는 선물이에요'), ids, false, [3, 4, 5], false).ok).toBe(false);
    expect(checkRecommendation(rec('예산에 맞는 인기 선물이에요'), ids, false, [3, 4, 5], false).ok).toBe(false);
    expect(checkRecommendation(rec('시원하게 오래가는 텀블러예요'), ids, false, [3, 4, 5], false).ok).toBe(true);
    // 금액대 안에서 고른 경우(exact)에는 "예산에 맞는"이 맞는 말이라 통과
    expect(checkRecommendation(rec('4만원대 예산에 딱 맞아요'), ids, false, [3, 4, 5], true).ok).toBe(true);
  });
  it('규칙 기반 추천: 채팅에 적은 금액대 안에서 고른다', () => {
    // 4만원대 상품은 3개(3·4·5), 향 키워드는 1만원대(1)에도 맞지만 범위 밖이라 빠진다
    const r = ruleRecommend(products, '1만원대', ['향 좋은 거', '4만원대로 보여줘']).map((x) => x.id);
    expect(r).toEqual([4, 3, 5]);
  });
});
