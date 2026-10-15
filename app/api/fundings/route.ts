import { randomBytes, randomUUID } from 'node:crypto';
import { adminClient } from '@/lib/supabase/admin';
import { currentUser } from '@/lib/supabase/server';
import { kstToday, parseWon, validateFunding } from '@/lib/rules';
import { fail, ok } from '@/lib/http';

const MAX_IMAGE = 5 * 1024 * 1024;

// 1단계: 펀딩 개설
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return fail('로그인이 필요해요', 401);

  const form = await req.formData();
  const input = {
    productName: String(form.get('productName') ?? ''),
    price: String(form.get('price') ?? ''),
    deadline: String(form.get('deadline') ?? ''),
  };
  const errors = validateFunding(input, kstToday());
  const file = form.get('image');
  if (file instanceof File && file.size > 0) {
    if (!file.type.startsWith('image/')) errors.image = '이미지 파일만 올릴 수 있어요';
    else if (file.size > MAX_IMAGE) errors.image = '이미지는 5MB까지 올릴 수 있어요';
  }
  if (Object.keys(errors).length) return fail('입력을 확인해 주세요', 422, { errors });

  const sb = adminClient();
  let imageUrl: string | null = null;
  if (file instanceof File && file.size > 0) {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `${user.id}/${randomUUID()}.${ext}`;
    const up = await sb.storage.from('product-images').upload(path, file, { contentType: file.type });
    if (up.error) return fail('이미지를 올리지 못했어요', 500);
    imageUrl = sb.storage.from('product-images').getPublicUrl(path).data.publicUrl;
  }

  const shareId = randomBytes(6).toString('base64url');
  const { data, error } = await sb
    .from('fundings')
    .insert({
      host_id: user.id,
      product_name: input.productName.trim(),
      price: parseWon(input.price),
      image_url: imageUrl,
      deadline: input.deadline,
      share_id: shareId,
    })
    .select('id, share_id')
    .single();
  if (error) return fail('펀딩을 만들지 못했어요', 500);
  return ok({ id: data.id, shareId: data.share_id }, 201);
}

// 내 펀딩 목록
export async function GET() {
  const user = await currentUser();
  if (!user) return fail('로그인이 필요해요', 401);
  const sb = adminClient();
  const { data } = await sb
    .from('fundings')
    .select('id, product_name, price, deadline, status, share_id, created_at')
    .eq('host_id', user.id)
    .order('created_at', { ascending: false });
  return ok({ fundings: data ?? [] });
}
