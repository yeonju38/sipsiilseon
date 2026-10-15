'use client';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { addDays, kstToday, validateFunding } from '@/lib/rules';
import { api } from '@/lib/api-client';
import { Busy, Field, TopBar, onEnter } from './ui';

// 1단계: 펀딩 개설 화면
export default function NewFundingForm() {
  const router = useRouter();
  const today = useMemo(() => kstToday(), []);
  const [f, setF] = useState({ productName: '', price: '', deadline: '' });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit() {
    const e = validateFunding(f, today);
    setErr(e);
    if (Object.keys(e).length) return;
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, v));
    if (file) fd.append('image', file);
    setBusy(true);
    const r = await api<{ id: string; shareId: string }>('/api/fundings', { method: 'POST', body: fd });
    setBusy(false);
    if (!r.ok) {
      if (r.status === 401) return router.push('/login?next=/new');
      return setErr(r.errors ?? { form: r.error });
    }
    router.push(`/mypage/${r.data.id}?created=1`);
  }

  return (
    <>
      <TopBar title="펀딩 열기" back="/mypage" />
      <div className="pad">
        <p className="sub" style={{ marginTop: 6 }}>생일에 받고 싶은 선물 하나를 적어 주세요.</p>
        <div className="glass card stack" style={{ marginTop: 16 }}>
          <Field label="상품명" required error={err.productName}>
            <input className={`inp ${err.productName ? 'bad' : ''}`} value={f.productName} onChange={(e) => setF({ ...f, productName: e.target.value })} {...onEnter(submit)} placeholder="상품명을 입력해 주세요" />
          </Field>
          <Field label="가격" required error={err.price}>
            <input className={`inp ${err.price ? 'bad' : ''}`} inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} {...onEnter(submit)} placeholder="숫자만 입력 (원)" />
          </Field>
          <Field label="이미지 (선택)" error={err.image}>
            <input className="inp" type="file" accept="image/*" style={{ paddingTop: 13, fontSize: 14 }}
              onChange={(e) => { const x = e.target.files?.[0] ?? null; setFile(x); setPreview(x ? URL.createObjectURL(x) : null); }} />
          </Field>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview && <img src={preview} alt="" style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover' }} />}
          <Field label="마감일" required error={err.deadline}>
            <input className={`inp ${err.deadline ? 'bad' : ''}`} type="date" min={addDays(today, 1)} max={addDays(today, 30)} value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} />
          </Field>
          <p className="muted" style={{ margin: '0 4px' }}>마감일은 내일부터 30일 안으로 정할 수 있어요.</p>
          {err.form && <div className="err" role="alert">{err.form}</div>}
        </div>
        <div style={{ marginTop: 20 }}><button className="btn btn-y" onClick={submit}>펀딩 열기</button></div>
      </div>
      {busy && <Busy text="펀딩을 여는 중" />}
    </>
  );
}
