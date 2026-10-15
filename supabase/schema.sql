-- =========================================================
-- 십시일선 DB 스키마 (Supabase SQL Editor에 통째로 붙여넣고 실행)
-- 모든 테이블은 RLS를 켜고 정책을 두지 않는다.
-- => 브라우저(anon 키)로는 아무것도 직접 읽을 수 없고,
--    Next.js 서버(service role 키)만 읽고 쓴다.
--    금액 비공개 규칙을 "화면"이 아니라 "서버"에서 지키기 위한 구조.
-- =========================================================

create extension if not exists pgcrypto;

-- 주최자 (Supabase Auth 사용자와 1:1)
create table if not exists public.hosts (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  points integer not null default 0 check (points >= 0),
  created_at timestamptz not null default now()
);

-- 펀딩
create table if not exists public.fundings (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.hosts(id) on delete cascade,
  product_name text not null check (length(trim(product_name)) > 0),
  price integer not null check (price > 0),
  image_url text,
  deadline date not null,
  status text not null default '진행중' check (status in ('진행중', '마감')),
  share_id text not null unique,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

-- 참여 (token: 결제한 참여자 본인만 메시지·인증서를 이어서 작성하기 위한 값)
create table if not exists public.participations (
  id uuid primary key default gen_random_uuid(),
  funding_id uuid not null references public.fundings(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  amount integer not null check (amount between 1000 and 100000),
  pay_status text not null default '테스트결제완료',
  message text,
  is_public boolean not null default true,
  token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);
create index if not exists participations_funding_idx on public.participations(funding_id);

-- 포인트 내역
create table if not exists public.point_logs (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.hosts(id) on delete cascade,
  funding_id uuid references public.fundings(id) on delete set null,
  type text not null check (type in ('적립', '사용', '이월')),
  amount integer not null check (amount >= 0),
  note text,
  created_at timestamptz not null default now()
);

-- 샘플 상품
create table if not exists public.sample_products (
  id serial primary key,
  name text not null,
  price integer not null check (price > 0),
  band text not null,
  emoji text not null,
  sort integer not null default 0
);

-- 주문 (장바구니에 담은 여러 상품을 한 번에 결제 = 주문 1건, 배송지도 1번만 입력)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  funding_id uuid not null references public.fundings(id) on delete cascade,
  host_id uuid not null references public.hosts(id) on delete cascade,
  order_no bigint generated always as identity,
  total_price integer not null,
  point_used integer not null default 0,
  extra_paid integer not null default 0,
  recipient text,
  phone text,
  address text,
  status text not null default '접수'
    check (status in ('접수', '주문완료', '배송중', '배송완료')),
  tracking text,
  created_at timestamptz not null default now()
);
-- 예전 스키마에 있던 '배송지대기' 상태를 없앤다 (이미 만든 DB에서 다시 실행해도 안전)
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check check (status in ('접수', '주문완료', '배송중', '배송완료'));

-- 주문에 담긴 상품들
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  name text not null,
  emoji text,
  price integer not null check (price > 0),
  qty integer not null default 1 check (qty between 1 and 10),
  sort integer not null default 0
);
create index if not exists order_items_order_idx on public.order_items(order_id);

-- 인증서
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  participation_id uuid not null unique references public.participations(id) on delete cascade,
  design text not null check (design in ('pink', 'modern', 'kids', 'charm', 'black')),
  text text not null,
  cert_no bigint generated always as identity,
  -- 인증서 다시 보기 링크용 무작위 코드 (/c/{share_code})
  share_code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  created_at timestamptz not null default now()
);
-- 이전 버전 스키마를 이미 실행했다면 코드 칸만 추가
alter table public.certificates add column if not exists share_code text unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);

alter table public.hosts enable row level security;
alter table public.fundings enable row level security;
alter table public.participations enable row level security;
alter table public.point_logs enable row level security;
alter table public.sample_products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.certificates enable row level security;

-- 가입하면 hosts 행 자동 생성 (가입 시 넘긴 name 사용)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.hosts (id, name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), '주최자'))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 한국 날짜 기준 오늘
create or replace function public.kst_today()
returns date language sql stable as $$
  select (now() at time zone 'Asia/Seoul')::date
$$;

-- 마감: 상태 변경 + 모인 금액 전체를 포인트로 적립 (한 번만 실행되도록)
create or replace function public.close_funding(p_funding uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  f public.fundings;
  t integer;
begin
  update public.fundings set status = '마감', closed_at = now()
   where id = p_funding and status = '진행중'
   returning * into f;
  if not found then return false; end if;

  select coalesce(sum(amount), 0) into t from public.participations where funding_id = p_funding;
  update public.hosts set points = points + t where id = f.host_id;
  insert into public.point_logs (host_id, funding_id, type, amount, note)
  values (f.host_id, p_funding, '적립', t, '펀딩 마감');
  return true;
end $$;

-- 접속 시 마감일 확인 (마감일 다음 날부터 자동 마감)
create or replace function public.close_if_due(p_funding uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.fundings
              where id = p_funding and status = '진행중' and deadline < public.kst_today()) then
    perform public.close_funding(p_funding);
  end if;
end $$;

-- 참여(테스트 결제). 결제 중 마감되면 "결제 시작 시점" 기준으로 인정
create or replace function public.add_participation(
  p_funding uuid, p_name text, p_amount integer, p_started_at timestamptz
) returns table (out_id uuid, out_token uuid)
language plpgsql security definer set search_path = public as $$
declare
  f public.fundings;
  r public.participations;
  late boolean := false;
begin
  perform public.close_if_due(p_funding);
  select * into f from public.fundings where public.fundings.id = p_funding for update;
  if not found then raise exception 'NOT_FOUND'; end if;

  if f.status = '마감' then
    if p_started_at is null or f.closed_at is null
       or p_started_at >= f.closed_at
       or p_started_at < now() - interval '10 minutes' then
      raise exception 'CLOSED';
    end if;
    late := true;
  end if;

  insert into public.participations (funding_id, name, amount)
  values (p_funding, trim(p_name), p_amount)
  returning * into r;

  if late then
    update public.hosts set points = points + p_amount where public.hosts.id = f.host_id;
    insert into public.point_logs (host_id, funding_id, type, amount, note)
    values (f.host_id, p_funding, '적립', p_amount, '결제 중 마감 (시작 시점 기준 인정)');
  end if;

  return query select r.id, r.token;
end $$;

-- (이전 버전의 단건 주문 함수가 남아 있으면 제거)
drop function if exists public.place_order(uuid, uuid, text, text, integer);

-- 장바구니 주문: 담은 상품 전체 합계에 포인트를 우선 사용, 부족하면 한 번에 추가 결제(테스트), 남으면 이월
-- p_items 예: [{"name":"이북리더기","emoji":"📖","price":150000,"qty":1}, ...] (가격은 API가 DB에서 다시 읽어 넘긴다)
create or replace function public.place_order(
  p_funding uuid, p_host uuid, p_items jsonb, p_recipient text, p_phone text, p_address text
) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  f public.fundings;
  h public.hosts;
  total integer;
  used integer;
  o public.orders;
  label text;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;

  select * into f from public.fundings where id = p_funding and host_id = p_host;
  if not found then raise exception 'NOT_FOUND'; end if;
  if f.status <> '마감' then raise exception 'NOT_CLOSED'; end if;

  select coalesce(sum((i->>'price')::integer * coalesce((i->>'qty')::integer, 1)), 0) into total from jsonb_array_elements(p_items) i;
  if total <= 0 then raise exception 'EMPTY_CART'; end if;

  select * into h from public.hosts where id = p_host for update;
  used := least(h.points, total);

  label := (p_items->0->>'name') ||
           case when coalesce((p_items->0->>'qty')::integer, 1) > 1 then ' ×' || (p_items->0->>'qty') else '' end ||
           case when jsonb_array_length(p_items) > 1 then ' 외 ' || (jsonb_array_length(p_items) - 1) || '건' else '' end;

  update public.hosts set points = points - used where id = p_host;
  if used > 0 then
    insert into public.point_logs (host_id, funding_id, type, amount, note)
    values (p_host, p_funding, '사용', used, label);
  end if;
  if h.points - used > 0 then
    insert into public.point_logs (host_id, funding_id, type, amount, note)
    values (p_host, p_funding, '이월', h.points - used, '남은 포인트');
  end if;

  insert into public.orders (funding_id, host_id, total_price, point_used, extra_paid, recipient, phone, address, status)
  values (p_funding, p_host, total, used, total - used, p_recipient, p_phone, p_address, '접수')
  returning * into o;

  insert into public.order_items (order_id, name, emoji, price, qty, sort)
  select o.id, i.value->>'name', i.value->>'emoji', (i.value->>'price')::integer, coalesce((i.value->>'qty')::integer, 1), i.ordinality::integer
  from jsonb_array_elements(p_items) with ordinality as i(value, ordinality);

  return o;
end $$;

-- 함수 실행 권한: 서버(service_role)만 호출할 수 있게 한다 (금액 규칙을 우회하지 못하도록)
revoke execute on function public.close_funding(uuid) from public, anon, authenticated;
revoke execute on function public.close_if_due(uuid) from public, anon, authenticated;
revoke execute on function public.add_participation(uuid, text, integer, timestamptz) from public, anon, authenticated;
revoke execute on function public.place_order(uuid, uuid, jsonb, text, text, text) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.close_funding(uuid) to service_role;
grant execute on function public.close_if_due(uuid) to service_role;
grant execute on function public.add_participation(uuid, text, integer, timestamptz) to service_role;
grant execute on function public.place_order(uuid, uuid, jsonb, text, text, text) to service_role;
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- 상품 이미지 저장소 (공개 읽기)
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

-- 샘플 상품 38개 (카카오톡 선물하기 전체 랭킹 1~100위 참고, 2026-10-15 17:00 기준으로 갱신)
-- 이미 운영 중인 DB는 이 파일 대신 supabase/updates/ 의 갱신 SQL을 실행한다 (상품 번호가 바뀌지 않게)
truncate public.sample_products restart identity;
insert into public.sample_products (band, name, price, emoji, sort) values
('1만원대','탬버린즈 미니 퍼퓸 핸드크림',18500,'🧴',1),('1만원대','그랑핸드 사쉐',18000,'🌿',2),('1만원대','가나디 스트레스볼 인형',16300,'🐶',3),
('1만원대','널담 뚱카롱 8구',13500,'🍬',4),('1만원대','제스프리 골드키위 12입',18800,'🥝',5),
('2만원대','스타벅스 핑크파우치+각인 텀블러',26250,'🥤',6),('2만원대','스타벅스 더블 초콜릿 케이크',29700,'🍫',7),('2만원대','먼작귀 페이스 핸드워머',22900,'🧤',8),
('2만원대','옵티젠 이뮨 멀티비타민&미네랄 10입',26900,'💊',9),('2만원대','올리타리아 올리브유 2병',22000,'🫒',10),('2만원대','하겐다즈 아이스크림 케이크',29900,'🍨',11),
('3만원대','록시땅 미니 핸드크림 6종 키트',34000,'🧴',12),('3만원대','오쏘몰 이뮨 8일',34000,'💊',13),('3만원대','조말론런던 핸드크림 30ml',30600,'🧴',14),
('3만원대','맥 러스터글래스 립스틱',33150,'💄',15),('3만원대','고디바 다크 초콜릿 크레페 케이크',39900,'🍫',16),('3만원대','헤라 립 글로스',36000,'💄',17),
('4만원대','입생로랑 캔디글로우 립밤',49000,'💄',18),('4만원대','맥 피지 필스 립밤',41000,'💄',19),('4만원대','스탠리 퀜처 텀블러 887ml',44100,'🥤',20),
('4만원대','조선호텔 애플망고 케이크',42000,'🥭',21),('4만원대','나스 아이코닉 블러쉬',43350,'🖌️',22),
('5만원대','디올 NO.1 기프트 립 글로우',50000,'💋',23),('5만원대','파머스기프트 프리미엄 과일선물세트',50000,'🍎',24),('5만원대','푸드장 프리미엄 구이세트 1.15kg',56800,'🥩',25),
('5만원대','르라보 오 드 퍼퓸 7ml',51000,'🌸',26),('5만원대','다니엘트루스 오일퍼퓸 10ml',56700,'🌸',27),
('6~9만원대','프라다 립 밤',60000,'💋',28),('6~9만원대','정관장 에브리타임 레귤러',67000,'🌱',29),('6~9만원대','농협안심한우 구이세트 600g',69800,'🥩',30),
('6~9만원대','케이스티파이 리플 폰케이스',81000,'📱',31),('6~9만원대','입생로랑 리브르 헤어 미스트',77000,'💨',32),
('10만원대 이상','농협안심한우 스페셜 구이세트 900g',117000,'🥩',33),('10만원대 이상','다이슨 슈퍼소닉 뉴럴',474050,'💨',34),('10만원대 이상','다이슨 에어랩 i.d.',539100,'💇',35),
('10만원대 이상','오쏘몰 이뮨 30+2입 기프트 에디션',105000,'💊',36),('10만원대 이상','농협안심한우 1++ 투뿔 1kg',158000,'🥩',37),('10만원대 이상','다이슨 에어스트레이트',416550,'💇',38);
