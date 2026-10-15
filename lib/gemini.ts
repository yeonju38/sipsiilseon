import 'server-only';

// Gemini API 호출 (인증서 문구와 선물 추천 챗봇이 함께 쓴다). 키는 서버 환경변수에만 있다
export type GeminiTurn = { role: 'user' | 'model'; text: string };

export async function askGemini(opts: {
  system: string;
  turns: GeminiTurn[];
  maxTokens: number;
  signal: AbortSignal;
  json?: boolean; // true면 JSON 형식으로만 답하게 한다
}): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('NO_KEY');
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    signal: opts.signal,
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: opts.system }] },
      contents: opts.turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
      generationConfig: {
        maxOutputTokens: opts.maxTokens,
        // 답하기 전 '생각' 단계를 최소로 줄여 시간 제한 안에 답이 오게 한다
        thinkingConfig: { thinkingLevel: 'minimal' },
        ...(opts.json ? { responseMimeType: 'application/json' } : {}),
      },
    }),
  });
  // 429 = 무료 사용량 초과
  if (!res.ok) throw new Error('HTTP_' + res.status);
  const data = await res.json();
  const parts: { text?: string; thought?: boolean }[] = data.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((p) => !p.thought)
    .map((p) => p.text ?? '')
    .join('')
    .trim();
}
