import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="pad" style={{ textAlign: 'center' }}>
      <div style={{ height: 120 }} />
      <div style={{ fontSize: 56 }}>🔍</div>
      <h1 className="title-xl" style={{ fontSize: 24 }}>페이지를 찾을 수 없어요</h1>
      <p className="sub">주소가 맞는지 다시 확인해 주세요.</p>
      <div style={{ marginTop: 28 }}><Link className="btn btn-g" href="/">처음으로</Link></div>
    </div>
  );
}
