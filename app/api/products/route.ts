import { adminClient } from '@/lib/supabase/admin';
import { ok } from '@/lib/http';

export async function GET() {
  const { data } = await adminClient().from('sample_products').select('id, name, price, band, emoji').order('sort');
  return ok({ products: data ?? [] });
}
