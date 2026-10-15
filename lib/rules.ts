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

export const won = (n: number) => n.toLocaleString('ko-KR') + '원';
export const pts = (n: number) => n.toLocaleString('ko-KR') + 'P';
