// 기획서 규칙을 순수 함수로 모은 파일. tests/rules.test.ts 에서 검사한다.

export const AMOUNT_MIN = 1000;
export const AMOUNT_MAX = 100000;
export const DEADLINE_MAX_DAYS = 30;
export const PHRASE_MAX_LEN = 40;
// 주문은 배송지를 같이 받아 바로 '접수'로 시작한다 ('배송지대기' 상태는 2026-10-15에 없앰)
export const ORDER_STATUSES = ['접수', '주문완료', '배송중', '배송완료'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const ORDER_STEPS = ORDER_STATUSES;
export const BANDS = ['1만원대', '2만원대', '3만원대', '4만원대', '5만원대', '6~9만원대', '10만원대 이상'] as const;

export const DESIGNS = [
  { id: 'pink', name: '로맨틱 핑크 프레임', mood: '핑크 바탕에 금색 곡선 장식, 머리 위 메달리온' },
  { id: 'modern', name: '모던 화이트·골드', mood: '큼직한 CERTIFICATE 글자, 금메달, 붉은 인장' },
  { id: 'kids', name: '키즈 상장', mood: '노랑 바탕에 곰 캐릭터, 손글씨' },
  { id: 'charm', name: '부적 카드', mood: '색종이 조각, 분홍 캐릭터, 빨간 도장' },
  { id: 'black', name: '블랙 골드', mood: '검정 바탕에 금박 글씨, 프리미엄 느낌' },
] as const;
export type DesignId = (typeof DESIGNS)[number]['id'];
export const isDesignId = (v: unknown): v is DesignId => DESIGNS.some((d) => d.id === v);

export const FALLBACK_PHRASES = [
  '당신은 {product}의 공동 주주입니다',
  '{product}의 한 귀퉁이는 내가 샀다!',
  '이 선물의 지분 일부를 보유하고 있습니다',
  '축하의 마음을 정식으로 출자했습니다',
  '{host}님의 생일 선물, 함께 만든 사람',
  '작은 보탬이 큰 선물이 되었습니다',
  '{product} 프로젝트의 든든한 투자자',
  '오늘의 선물은 우리가 같이 샀어요',
  '십시일선이 인정한 진짜 친구',
  '마음을 보태 선물을 완성했습니다',
];

/* ---------- 날짜 (한국 시간 기준 YYYY-MM-DD) ---------- */
export function kstToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}
export function daysBetween(from: string, to: string): number {
  const a = Date.parse(from + 'T00:00:00Z');
  const b = Date.parse(to + 'T00:00:00Z');
  return Math.round((b - a) / 86400000);
}

/* ---------- 입력 검증 (에러 문구는 화면에 그대로 표시) ---------- */
export function parseWon(raw: unknown): number | null {
  const s = String(raw ?? '').replace(/,/g, '').trim();
  if (!/^\d+$/.test(s)) return null;
  return Number(s);
}

export function validateAmount(raw: unknown): string | null {
  const s = String(raw ?? '').replace(/,/g, '').trim();
  if (!s) return '금액을 입력해 주세요';
  const n = parseWon(s);
  if (n === null) return '금액은 숫자만 입력해 주세요';
  if (n < AMOUNT_MIN || n > AMOUNT_MAX) return '1,000원부터 100,000원까지 보탤 수 있어요';
  return null;
}

export type FundingInput = { productName?: string; price?: string; deadline?: string };
export function validateFunding(input: FundingInput, today: string): Record<string, string> {
  const e: Record<string, string> = {};
  if (!(input.productName ?? '').trim()) e.productName = '상품명을 입력해 주세요';
  const priceRaw = String(input.price ?? '').replace(/,/g, '').trim();
  if (!priceRaw) e.price = '가격을 입력해 주세요';
  else if (parseWon(priceRaw) === null) e.price = '가격은 숫자만 입력해 주세요';
  else if ((parseWon(priceRaw) as number) < 1) e.price = '가격을 1원 이상으로 입력해 주세요';
  if (!input.deadline) e.deadline = '마감일을 선택해 주세요';
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(input.deadline)) e.deadline = '마감일 형식이 올바르지 않아요';
  else {
    const diff = daysBetween(today, input.deadline);
    if (diff < 1 || diff > DEADLINE_MAX_DAYS) e.deadline = '마감일은 내일부터 30일 안으로 정해 주세요';
  }
  return e;
}

export function validateAddress(a: { recipient?: string; phone?: string; address?: string }): Record<string, string> {
  const e: Record<string, string> = {};
  if (!(a.recipient ?? '').trim()) e.recipient = '받는 사람을 입력해 주세요';
  const p = (a.phone ?? '').trim();
  if (!p) e.phone = '연락처를 입력해 주세요';
  else if (!/^[0-9-]{9,13}$/.test(p)) e.phone = '연락처는 숫자와 - 만 입력해 주세요';
  if (!(a.address ?? '').trim()) e.address = '주소를 입력해 주세요';
  return e;
}

/* ---------- 주최자 아이디 ---------- */
// Supabase 로그인은 이메일이 필요해서, 아이디를 이 주소 뒤에 붙인 이메일로 바꿔 쓴다 (메일은 보내지 않음)
export const LOGIN_ID_DOMAIN = 'sipsiilseon.app';
// 대문자로 쳐도 소문자로 맞추고 앞뒤 공백을 지운다
export const normalizeLoginId = (raw: string) => raw.trim().toLowerCase();
export function validateLoginId(raw: string): string | null {
  const id = normalizeLoginId(raw);
  if (!id) return '아이디를 입력해 주세요';
  if (!/^[a-z0-9]{4,20}$/.test(id)) return '아이디는 영문 소문자와 숫자로 4~20자 입력해 주세요';
  return null;
}
export const loginIdToEmail = (raw: string) => `${normalizeLoginId(raw)}@${LOGIN_ID_DOMAIN}`;

/* ---------- 관리자 로그인 시도 제한 ---------- */
// 같은 곳(IP)에서 10분 안에 5번 틀리면, 첫 실패부터 10분이 지날 때까지 막는다 (비밀번호 마구 대입 방지)
export const ADMIN_LOGIN_MAX_FAILS = 5;
export const ADMIN_LOGIN_WINDOW_MS = 10 * 60 * 1000;
export type LoginAttempt = { fails: number; since: number };
// 막혀 있으면 남은 시간(ms), 아니면 0
export function adminLoginWait(a: LoginAttempt | undefined, now: number): number {
  if (!a || now - a.since >= ADMIN_LOGIN_WINDOW_MS) return 0;
  return a.fails >= ADMIN_LOGIN_MAX_FAILS ? ADMIN_LOGIN_WINDOW_MS - (now - a.since) : 0;
}
// 실패 1번 기록 (10분이 지났으면 새로 셈)
export function recordAdminFail(a: LoginAttempt | undefined, now: number): LoginAttempt {
  if (!a || now - a.since >= ADMIN_LOGIN_WINDOW_MS) return { fails: 1, since: now };
  return { fails: a.fails + 1, since: a.since };
}

/* ---------- 첫 화면: 공유 링크·코드 입력 ---------- */
// 공유 ID는 8자리(영문 대소문자·숫자·-·_). 링크 전체를 붙여넣어도 /f/ 뒤의 8자리만 꺼낸다
export function parseShareCode(raw: string): string | null {
  const s = raw.trim();
  const fromLink = s.match(/\/f\/([A-Za-z0-9_-]{8})(?:[/?#]|$)/);
  if (fromLink) return fromLink[1];
  return /^[A-Za-z0-9_-]{8}$/.test(s) ? s : null;
}

/* ---------- 계산 ---------- */
export function achievementRate(total: number, price: number): number {
  if (price <= 0) return 0;
  return Math.floor((total * 100) / price);
}

/** 포인트 우선 사용. 부족하면 추가 결제, 남으면 이월 */
export function computeOrder(points: number, price: number) {
  const used = Math.min(points, price);
  return { used, extra: price - used, left: points - used };
}

/* ---------- 장바구니: 담은 상품 합계로 한 번에 계산 ---------- */
export const CART_MAX_ITEMS = 10; // 담을 수 있는 상품 종류 수
export const CART_MAX_QTY = 10; // 상품 1개당 최대 수량
export type CartLine = { price: number; qty: number };
export function cartSummary(points: number, lines: CartLine[]) {
  const total = lines.reduce((a, l) => a + l.price * l.qty, 0);
  return { count: lines.reduce((a, l) => a + l.qty, 0), total, ...computeOrder(points, total) };
}
export function clampQty(n: number): number {
  return Math.min(CART_MAX_QTY, Math.max(1, Math.floor(Number(n) || 1)));
}
/** 장바구니 검사: 상품 1~10종, 수량 1~10개. 같은 상품이 여러 번 오면 수량을 합친다 */
export function validateCart(items: unknown): { lines: { id: number | 'target'; qty: number }[]; error: string | null } {
  if (!Array.isArray(items)) return { lines: [], error: '담은 상품이 없어요' };
  const lines: { id: number | 'target'; qty: number }[] = [];
  for (const x of items) {
    const raw = x && typeof x === 'object' ? (x as { id?: unknown }).id : undefined;
    const id = raw === 'target' ? 'target' : Number(raw);
    const qty = Number((x as { qty?: unknown })?.qty ?? 1);
    if (id !== 'target' && !Number.isInteger(id)) return { lines: [], error: '상품 정보가 올바르지 않아요' };
    if (!Number.isInteger(qty) || qty < 1 || qty > CART_MAX_QTY) return { lines: [], error: `수량은 1~${CART_MAX_QTY}개로 정해 주세요` };
    const same = lines.find((l) => l.id === id);
    if (same) { same.qty += qty; if (same.qty > CART_MAX_QTY) return { lines: [], error: `수량은 1~${CART_MAX_QTY}개로 정해 주세요` }; }
    else lines.push({ id, qty });
  }
  if (lines.length === 0) return { lines: [], error: '담은 상품이 없어요' };
  if (lines.length > CART_MAX_ITEMS) return { lines: [], error: `한 번에 ${CART_MAX_ITEMS}종류까지 담을 수 있어요` };
  return { lines, error: null };
}

/* ---------- 관리자 통계 (금액 합계는 내지 않고 개수·달성률만) ---------- */
export type StatsInput = {
  fundings: { id: string; price: number; status: string }[];
  participations: { funding_id: string; amount: number }[];
  orders: { status: string }[];
  certificates: number;
};
export function adminStats(i: StatsInput) {
  const sums = new Map<string, number>();
  for (const p of i.participations) sums.set(p.funding_id, (sums.get(p.funding_id) ?? 0) + p.amount);
  const rates = i.fundings.map((f) => achievementRate(sums.get(f.id) ?? 0, f.price));
  const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<(typeof ORDER_STATUSES)[number], number>;
  for (const o of i.orders) if (o.status in byStatus) byStatus[o.status as (typeof ORDER_STATUSES)[number]]++;
  return {
    fundings: i.fundings.length,
    open: i.fundings.filter((f) => f.status === '진행중').length,
    closed: i.fundings.filter((f) => f.status === '마감').length,
    avgRate: rates.length ? Math.round(rates.reduce((a, r) => a + r, 0) / rates.length) : 0,
    achieved: rates.filter((r) => r >= 100).length,
    participations: i.participations.length,
    certificates: i.certificates,
    orders: i.orders.length,
    ordersByStatus: byStatus,
  };
}
export type AdminStats = ReturnType<typeof adminStats>;

/* ---------- 관리자 주문 나눠 보기 ---------- */
export type AdminOrderLike = { order_no: number; status: string; host_name: string; funding_name: string; recipient: string | null; order_items: { name: string }[] };
/** 상태 탭('전체' 또는 주문 상태)과 검색어(주문번호·주최자·펀딩·받는 사람·상품명)로 거른다 */
export function filterAdminOrders<T extends AdminOrderLike>(orders: T[], tab: string, query: string): T[] {
  const q = query.trim().toLowerCase().replace(/^#/, '');
  return orders.filter((o) => {
    if (tab !== '전체' && o.status !== tab) return false;
    if (!q) return true;
    const text = [String(o.order_no), o.host_name, o.funding_name, o.recipient ?? '', ...o.order_items.map((i) => i.name)].join(' ').toLowerCase();
    return text.includes(q);
  });
}
/** 주최자별로 묶는다 (처음 나온 순서 유지) */
export function groupByHost<T extends { host_name: string }>(orders: T[]): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const o of orders) m.set(o.host_name, [...(m.get(o.host_name) ?? []), o]);
  return [...m.entries()];
}

/* ---------- 참여 버튼 문구: {금액}으로 {상품명} {재치 문구} ---------- */
export const AMOUNT_PRESETS = [10000, 30000, 50000] as const;
export function amountLabel(amount: number, product: string): string {
  // 모든 상품에 같은 문구 (예전에는 이북리더기만 '전원 버튼 사기'로 달랐음)
  if (amount === 10000) return `1만원으로 ${product} 리본 달아주기`;
  if (amount === 30000) return `3만원으로 ${product} 사준 사람 되기`;
  if (amount === 50000) return `5만원으로 ${product} 주주 되기`;
  return '직접 정하기';
}

/* ---------- 외부 공개용 데이터: 개별 금액을 절대 포함하지 않음 ---------- */
export type FundingRow = {
  product_name: string;
  price: number;
  image_url: string | null;
  deadline: string;
  status: '진행중' | '마감';
  share_id: string;
};
export type ParticipationRow = { name: string; amount: number; message: string | null; is_public: boolean };

export function toPublicView(f: FundingRow, parts: ParticipationRow[], hostName: string) {
  const total = parts.reduce((a, p) => a + p.amount, 0);
  return {
    hostName,
    productName: f.product_name,
    goalPrice: f.price,
    imageUrl: f.image_url,
    deadline: f.deadline,
    status: f.status,
    rate: achievementRate(total, f.price),
    participants: parts.map((p) => ({ name: p.name })),
    messages: parts.filter((p) => p.is_public && p.message).map((p) => ({ name: p.name, message: p.message as string })),
  };
}
export type PublicView = ReturnType<typeof toPublicView>;

/** 객체 어디에도 금지된 키가 없는지 (테스트·점검용) */
export function hasKeyDeep(o: unknown, keys: string[]): boolean {
  if (Array.isArray(o)) return o.some((x) => hasKeyDeep(x, keys));
  if (o && typeof o === 'object')
    return Object.entries(o).some(([k, v]) => keys.includes(k) || hasKeyDeep(v, keys));
  return false;
}

/* ---------- 인증서 문구 검사 (서비스 루프의 "확인" 단계) ---------- */
export type PhraseCtx = { name: string; product: string; host: string; amount: number };
export function checkPhrase(text: string, c: PhraseCtx): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const forms = [String(c.amount), c.amount.toLocaleString('ko-KR'), `${c.amount / 10000}만`];
  if (forms.some((f) => text.includes(f)) || /\d[\d,]*\s*원/.test(text)) reasons.push('금액 숫자 포함');
  if (text.length > PHRASE_MAX_LEN) reasons.push(`너무 김(${text.length}자)`);
  if (!text.includes(c.name) && !text.includes(c.product)) reasons.push('이름·상품명 없음');
  if (!text.trim()) reasons.push('빈 문구');
  return { ok: reasons.length === 0, reasons };
}
export function fallbackPhrase(c: PhraseCtx, rand: () => number = Math.random): string {
  const t = FALLBACK_PHRASES[Math.floor(rand() * FALLBACK_PHRASES.length)];
  return t.replace('{product}', c.product).replace('{host}', c.host);
}
/** AI에는 금액 숫자 대신 말로 된 금액대만 넘긴다 */
export function amountTone(amount: number): string {
  if (amount < 20000) return '가볍게';
  if (amount < 50000) return '든든하게';
  return '크게';
}

/* ---------- 선물 추천 챗봇 ---------- */
export const CHAT_MSG_MAX = 100; // 사용자 메시지 1개 글자 수
export const CHAT_MAX_TURNS = 6; // 사용자가 보낼 수 있는 메시지 수 (예산 버튼 포함)
export const CHAT_ASK_TURNS = 3; // 이 횟수부터는 질문하지 말고 반드시 추천
export const BUDGET_ANY = '상관없음';
export const BUDGETS = [...BANDS, BUDGET_ANY] as const;
const CHAT_MODEL_MAX = 300; // 화면에서 다시 보내 주는 AI 답의 글자 수
const REASON_MAX = 60;

export type ChatTurn = { role: 'user' | 'model'; text: string };
export type RecProduct = { id: number; name: string; price: number; band: string };
export type RecItem = { id: number; reason: string };

/** 화면이 보낸 대화 기록 검사: 사용자로 시작·끝, 번갈아, 글자 수·횟수 제한 */
export function validateChat(raw: unknown): { turns: ChatTurn[]; error: string | null } {
  const bad = (error: string) => ({ turns: [], error });
  if (!Array.isArray(raw) || raw.length === 0) return bad('대화 내용이 없어요');
  const turns: ChatTurn[] = [];
  for (let i = 0; i < raw.length; i++) {
    const t = raw[i] as { role?: unknown; text?: unknown };
    const role = i % 2 === 0 ? 'user' : 'model';
    if (t?.role !== role || typeof t.text !== 'string') return bad('대화 형식이 올바르지 않아요');
    const text = t.text.trim();
    if (!text) return bad('메시지를 입력해 주세요');
    if (role === 'user' && text.length > CHAT_MSG_MAX) return bad(`메시지는 ${CHAT_MSG_MAX}자까지 쓸 수 있어요`);
    if (role === 'model' && text.length > CHAT_MODEL_MAX) return bad('대화 형식이 올바르지 않아요');
    turns.push({ role, text });
  }
  if (turns[turns.length - 1].role !== 'user') return bad('대화 형식이 올바르지 않아요');
  if (userTurnCount(turns) > CHAT_MAX_TURNS) return bad(`대화는 ${CHAT_MAX_TURNS}번까지예요. 처음부터 다시 해 주세요`);
  return { turns, error: null };
}
export const userTurnCount = (turns: ChatTurn[]) => turns.filter((t) => t.role === 'user').length;
/** 사용자가 3번 이상 말했으면 더 묻지 말고 추천한다 */
export const mustRecommend = (turns: ChatTurn[]) => userTurnCount(turns) >= CHAT_ASK_TURNS;

export type RecAnswer = { type: 'ask'; text: string } | { type: 'recommend'; items: RecItem[] };

// 사용자가 말한 가격 범위 (원). max가 null이면 상한 없음, label은 화면 안내용 (예: "20만원대")
export type PriceRange = { min: number; max: number | null; label: string };

/**
 * 사용자가 채팅에 적은 금액대. 여러 번 말했으면 가장 마지막 말을 따른다.
 * "5만원대" → 5만~5만 9,999원, "10만원대" → 10만~19만 9,999원, "6~9만원대" → 6만~9만 9,999원,
 * "10만원대 이상" → 10만원 이상. 금액대를 말하지 않았으면 null
 */
export function priceRangeFromTexts(texts: string[]): PriceRange | null {
  for (let i = texts.length - 1; i >= 0; i--) {
    const m = texts[i].replace(/\s+/g, '').match(/(\d+)(?:~(\d+))?만원대(이상)?/);
    if (!m) continue;
    const from = Number(m[1]);
    const to = m[2] ? Number(m[2]) : from;
    if (!from || to < from) continue;
    const min = from * 10000;
    const label = `${m[2] ? `${from}~${to}` : from}만원대${m[3] ? ' 이상' : ''}`;
    if (m[3]) return { min, max: null, label };
    // 끝자리 0 개수만큼 범위가 넓어진다: 5 → 1만 단위, 10·20 → 10만 단위, 100 → 100만 단위
    const zeros = String(to).match(/0*$/)![0].length;
    return { min, max: (to + 10 ** zeros) * 10000 - 1, label };
  }
  return null;
}
export const inPriceRange = (price: number, r: PriceRange) => price >= r.min && (r.max === null || price <= r.max);
/** 가격이 범위에서 얼마나 떨어졌는지 (범위 안이면 0) */
const rangeGap = (price: number, r: PriceRange) =>
  price < r.min ? r.min - price : r.max !== null && price > r.max ? price - r.max : 0;

/**
 * 말한 금액대에 맞춰 추천 후보를 고른다.
 * 범위 안 상품이 3개 이상이면 그 상품들(exact), 3개 미만이면 가격이 가장 가까운 3개(exact 아님). 금액대를 안 말했으면 null
 */
export function pickByRange<T extends { price: number }>(
  products: T[],
  r: PriceRange | null,
): { products: T[]; exact: boolean } | null {
  if (!r) return null;
  const inside = products.filter((p) => inPriceRange(p.price, r));
  if (inside.length >= 3) return { products: inside, exact: true };
  // 가까운 순, 같으면 원래 순서(인기순)
  const near = products
    .map((p, order) => ({ p, order, gap: rangeGap(p.price, r) }))
    .sort((a, b) => a.gap - b.gap || a.order - b.order)
    .slice(0, 3)
    .map((x) => x.p);
  return { products: near, exact: false };
}
/** 말한 금액대 상품이 없어 가까운 가격으로 골랐을 때 화면 안내 */
export const nearPriceNote = (r: PriceRange) => `${r.label} 상품이 없어 가까운 가격으로 골랐어요`;

// 금액대에 안 맞는 상품을 골랐는데 이유에 "딱 맞는", "30만원대 예산에" 같은 말을 쓰면 틀린 말이라 막는다
const PRICE_FIT_WORDS = /딱\s*맞|예산에\s*맞|가격대에\s*맞|\d+\s*만\s*원\s*대/;

/** AI 답(JSON) 검사: 질문이거나, 목록 안의 서로 다른 상품 3개 + 이유 (+ 사용자가 말한 금액대 안의 상품) */
export function checkRecommendation(
  text: string,
  productIds: number[],
  forceRecommend: boolean,
  rangeIds: number[] | null = null, // 사용자가 말한 금액대에 맞춰 고른 상품 번호. null이면 가격 검사 안 함
  rangeExact = true, // false면 금액대 상품이 없어 가까운 가격으로 고른 것 → 이유에 "딱 맞는" 같은 말 금지
): { ok: true; answer: RecAnswer } | { ok: false; reasons: string[] } {
  let d: { type?: unknown; text?: unknown; items?: unknown };
  try {
    d = JSON.parse(text);
  } catch {
    return { ok: false, reasons: ['JSON 아님'] };
  }
  if (d?.type === 'ask') {
    if (forceRecommend) return { ok: false, reasons: ['추천해야 할 차례에 질문함'] };
    const q = typeof d.text === 'string' ? d.text.trim() : '';
    if (!q) return { ok: false, reasons: ['빈 질문'] };
    if (q.length > 120) return { ok: false, reasons: [`질문이 너무 김(${q.length}자)`] };
    return { ok: true, answer: { type: 'ask', text: q } };
  }
  if (d?.type !== 'recommend' || !Array.isArray(d.items)) return { ok: false, reasons: ['형식 오류'] };
  const reasons: string[] = [];
  const items: RecItem[] = [];
  for (const x of d.items as { id?: unknown; reason?: unknown }[]) {
    const id = Number(x?.id);
    const reason = typeof x?.reason === 'string' ? x.reason.trim() : '';
    if (!productIds.includes(id)) reasons.push(`목록에 없는 상품(${String(x?.id)})`);
    else if (items.some((it) => it.id === id)) reasons.push('같은 상품 중복');
    else if (rangeIds && !rangeIds.includes(id)) reasons.push(`말한 금액대 밖의 상품(${id})`);
    if (!reason) reasons.push('이유 없음');
    else if (reason.length > REASON_MAX) reasons.push(`이유가 너무 김(${reason.length}자)`);
    else if (!rangeExact && PRICE_FIT_WORDS.test(reason)) reasons.push('금액대에 맞다는 틀린 이유');
    items.push({ id, reason });
  }
  if (items.length !== 3) reasons.push(`추천 개수 ${items.length}개`);
  if (reasons.length) return { ok: false, reasons };
  return { ok: true, answer: { type: 'recommend', items } };
}

// 규칙 기반 추천에 쓰는 관심사 키워드 (words: 사용자가 쓴 말, match: 상품명에 들어간 말)
const INTERESTS = [
  { words: ['향', '퍼퓸', '냄새', '미스트', '핸드크림'], match: ['퍼퓸', '핸드크림', '사쉐', '미스트', '핸드 밤'], reason: '좋은 향을 좋아한다고 해서 골랐어요' },
  { words: ['화장', '메이크업', '립', '뷰티', '꾸미'], match: ['립', '브러쉬', '글로스'], reason: '꾸미는 걸 좋아한다고 해서 골랐어요' },
  { words: ['먹', '음식', '디저트', '달달', '단 거', '케이크', '간식', '고기', '과일'], match: ['케이크', '뚱카롱', '과일', '한우', '구이', '뚝심', '아이스크림'], reason: '맛있는 걸 좋아한다고 해서 골랐어요' },
  { words: ['건강', '피곤', '영양', '운동', '비타민', '면역'], match: ['비타민', '오쏘몰', '정관장'], reason: '건강을 챙기고 싶다고 해서 골랐어요' },
  { words: ['커피', '카페', '음료', '텀블러'], match: ['텀블러', '네스프레소'], reason: '커피·음료를 즐긴다고 해서 골랐어요' },
  { words: ['귀여', '캐릭터', '인형', '잠', '휴식', '쉬고', '추위'], match: ['먼작귀', '가나디', '쿠션', '워머'], reason: '귀엽고 포근한 걸 좋아한다고 해서 골랐어요' },
  { words: ['책', '독서', '읽'], match: ['이북리더기'], reason: '책 읽기를 좋아한다고 해서 골랐어요' },
  { words: ['머리', '헤어', '드라이'], match: ['에어랩', '헤어'], reason: '머리 손질에 관심이 있다고 해서 골랐어요' },
];

/** AI가 안 될 때 쓰는 규칙 기반 추천: (말한 금액대 안에서) 관심사 키워드 점수 + 예산에 가까운 순 */
export function ruleRecommend(products: RecProduct[], budget: string, userTexts: string[]): RecItem[] {
  const said = userTexts.join(' ');
  const hits = INTERESTS.filter((g) => g.words.some((w) => said.includes(w)));
  const budgetIdx = (BANDS as readonly string[]).indexOf(budget); // -1이면 예산 상관없음
  const byRange = pickByRange(products, priceRangeFromTexts(userTexts));
  const pool = byRange?.products ?? products;
  const scored = pool.map((p, order) => {
    const hit = hits.find((g) => g.match.some((m) => p.name.includes(m)));
    const bandIdx = (BANDS as readonly string[]).indexOf(p.band);
    const gap = budgetIdx < 0 ? 0 : Math.abs(bandIdx - budgetIdx);
    return { p, order, hit, gap };
  });
  // 1순위: 관심사가 맞는 상품, 2순위: 예산에 가까운 상품, 3순위: 원래 순서(인기순)
  scored.sort((a, b) => Number(!!b.hit) - Number(!!a.hit) || a.gap - b.gap || a.order - b.order);
  return scored.slice(0, 3).map((s) => ({
    id: s.p.id,
    reason: s.hit
      ? s.hit.reason
      : byRange && !byRange.exact
        ? '말한 가격에 가장 가까운 선물이에요'
        : budgetIdx >= 0 ? `${budget} 예산에 맞는 인기 선물이에요` : '많이 주고받는 인기 선물이에요',
  }));
}

export const won = (n: number) => n.toLocaleString('ko-KR') + '원';
export const pts = (n: number) => n.toLocaleString('ko-KR') + 'P';
