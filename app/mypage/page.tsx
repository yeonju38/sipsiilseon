import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/supabase/server';
import { adminClient } from '@/lib/supabase/admin';
import { won } from '@/lib/rules';
import { TopBar } from '@/components/ui';
import LogoutButton from '@/components/LogoutButton';

export const dynamic = 'force-dynamic';

export default async function MyPage() {
  const user = await currentUser();
  if (!user) redirect('/login?next=/mypage');
  const sb = adminClient();
  const [{ data: host }, { data: list }] = await Promise.all([
    sb.from('hosts').select('name, points').eq('id', user.id).single(),
    sb.from('fundings').select('id, product_name, price, deadline, status').eq('host_id', user.id).order('created_at', { ascending: false }),
  ]);
  return (
    <>
      <TopBar title="내 펀딩" back="/" />
      <div className="pad">
        <div className="glass card" style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="orb lg">P</div>
          <div style={{ flex: 1 }}><div className="muted">{host?.name}님의 선물 포인트</div><div className="big-num" style={{ fontSize: 28 }}>{(host?.points ?? 0).toLocaleString('ko-KR')}P</div></div>
        </div>
        <div className="sec">
          <div className="sec-h"><h2>펀딩</h2></div>
          {list && list.length ? (
            <div className="glass group">
              {list.map((f) => (
                <Link key={f.id} className="row" href={`/mypage/${f.id}`}>
                  <div className="orb">🎁</div>
                  <div className="main"><div className="nm">{f.product_name}</div><div className="ds">목표 {won(f.price)} · {f.deadline}까지</div></div>
                  <span className={`chip ${f.status === '마감' ? '' : 'y'}`}>{f.status}</span>
                </Link>
              ))}
            </div>
          ) : <div className="glass empty">아직 연 펀딩이 없어요.</div>}
        </div>
        <div style={{ marginTop: 22 }}><Link className="btn btn-y" href="/new">새 펀딩 열기</Link></div>
        <div style={{ marginTop: 16, textAlign: 'center' }}><LogoutButton /></div>
      </div>
    </>
  );
}
