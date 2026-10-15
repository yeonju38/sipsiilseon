'use client';
import { useEffect, useRef, useState } from 'react';
import { BUDGETS, CHAT_MAX_TURNS, CHAT_MSG_MAX, won } from '@/lib/rules';
import { api } from '@/lib/api-client';
import { Sheet, onEnter } from './ui';

type RecCard = { id: number; name: string; price: number; emoji: string; reason: string };
type Msg = { role: 'user' | 'model'; text: string; items?: RecCard[]; rule?: boolean; note?: string | null };
type Answer =
  | { type: 'ask'; text: string; source: 'ai' | 'rule' }
  | { type: 'recommend'; items: RecCard[]; source: 'ai' | 'rule'; note?: string | null };

// 펀딩 열기 화면의 AI 선물 추천 대화창 (예산 버튼 → 질문 2~3개 → 샘플 상품 3개 추천)
export default function GiftChat({ onPick, onClose }: { onPick: (name: string, price: number) => void; onClose: () => void }) {
  const [budget, setBudget] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const logRef = useRef<HTMLDivElement>(null);

  const userCount = msgs.filter((m) => m.role === 'user').length;
  const left = CHAT_MAX_TURNS - userCount;

  // 새 메시지가 오면 맨 아래로 스크롤
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs, busy]);

  async function send(text: string, b: string) {
    const next: Msg[] = [...msgs, { role: 'user', text }];
    setMsgs(next);
    setErr('');
    setBusy(true);
    const r = await api<Answer>('/api/recommend', {
      method: 'POST',
      body: JSON.stringify({ budget: b, turns: next.map((m) => ({ role: m.role, text: m.text })) }),
    });
    setBusy(false);
    if (!r.ok) {
      // 실패하면 보낸 메시지를 되돌리고 입력칸 아래에 에러 표시
      setMsgs(msgs);
      if (msgs.length === 0) setBudget(null);
      else setInput(text);
      return setErr(r.error);
    }
    const a = r.data;
    if (a.type === 'ask') setMsgs([...next, { role: 'model', text: a.text }]);
    else
      setMsgs([
        ...next,
        { role: 'model', text: '추천: ' + a.items.map((x) => x.name).join(', '), items: a.items, rule: a.source === 'rule', note: a.note },
      ]);
  }

  function pickBudget(b: string) {
    setBudget(b);
    send(b === '상관없음' ? '예산은 상관없어요' : `예산은 ${b}${roParticle(b)} 생각해요`, b);
  }

  // 마지막 글자에 받침이 있으면 '으로', 없거나 ㄹ 받침이면 '로' (예: 5만원대로, 10만원대 이상으로)
  function roParticle(word: string) {
    const code = word.charCodeAt(word.length - 1) - 0xac00;
    if (code < 0 || code > 11171) return '로';
    const batchim = code % 28;
    return batchim === 0 || batchim === 8 ? '로' : '으로';
  }

  function submit() {
    const t = input.trim();
    if (!t || busy || !budget) return;
    if (t.length > CHAT_MSG_MAX) return setErr(`메시지는 ${CHAT_MSG_MAX}자까지 쓸 수 있어요`);
    setInput('');
    send(t, budget);
  }

  function reset() {
    setBudget(null);
    setMsgs([]);
    setInput('');
    setErr('');
  }

  return (
    <Sheet onClose={onClose}>
      <div className="chat">
        <div className="chat-head">
          <h3>AI 선물 추천</h3>
          <button className="x-btn" onClick={onClose} aria-label="닫기">✕</button>
        </div>
        <div className="muted chat-note">실명·연락처 같은 개인정보는 적지 마세요. 대화는 AI(Google Gemini)로 보내져요.</div>

        <div className="chat-log" ref={logRef}>
          <div className="bub ai">받고 싶은 선물을 같이 찾아볼게요. 먼저 예산을 골라 주세요.</div>
          {!budget && (
            <div className="chips">
              {BUDGETS.map((b) => (
                <button key={b} className="chip y" onClick={() => pickBudget(b)}>{b}</button>
              ))}
            </div>
          )}
          {msgs.map((m, i) =>
            m.items ? (
              <div key={i} className="rec-list">
                <div className="bub ai">이런 선물은 어떠세요?</div>
                {/* 말한 금액대 상품이 없어 가까운 가격으로 골랐을 때 안내 */}
                {m.note && <div className="muted">{m.note}</div>}
                {m.items.map((it) => (
                  <div key={it.id} className="rec">
                    <div className="rec-ic">{it.emoji}</div>
                    <div className="rec-tx">
                      <b>{it.name}</b>
                      <span>{won(it.price)}</span>
                      <small>{it.reason}</small>
                    </div>
                    <button className="rec-go" onClick={() => onPick(it.name, it.price)}>이걸로 할래요</button>
                  </div>
                ))}
                {m.rule && <div className="muted">AI 연결이 어려워 기본 추천으로 보여 드려요.</div>}
              </div>
            ) : (
              <div key={i} className={`bub ${m.role === 'user' ? 'me' : 'ai'}`}>{m.text}</div>
            ),
          )}
          {busy && <div className="bub ai sk" style={{ width: 140, height: 42 }} aria-label="답을 기다리는 중" />}
        </div>

        {budget && left > 0 && (
          <div>
            <div className="chat-in">
              <input
                className={`inp ${err ? 'bad' : ''}`}
                value={input}
                maxLength={CHAT_MSG_MAX}
                disabled={busy}
                onChange={(e) => { setInput(e.target.value); if (err) setErr(''); }}
                {...onEnter(submit)}
                placeholder={msgs.some((m) => m.items) ? '다른 게 좋다면 말해 주세요' : '편하게 답해 주세요'}
              />
              <button className="chat-send" onClick={submit} disabled={busy || !input.trim()}>보내기</button>
            </div>
            {err && <div className="err" role="alert">{err}</div>}
          </div>
        )}
        {!budget && err && <div className="err" role="alert">{err}</div>}
        <div className="chat-foot">
          <span className="muted">{budget ? (left > 0 ? `남은 대화 ${left}번` : '대화를 다 썼어요') : ''}</span>
          {msgs.length > 0 && <button className="linkbtn" onClick={reset} disabled={busy}>처음부터</button>}
        </div>
      </div>
    </Sheet>
  );
}
