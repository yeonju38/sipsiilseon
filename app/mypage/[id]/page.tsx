import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/supabase/server';
import HostFunding from '@/components/HostFunding';

export const dynamic = 'force-dynamic';

export default async function FundingHostPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { id } = await params;
  const { created } = await searchParams;
  if (!(await currentUser())) redirect(`/login?next=/mypage/${id}`);
  return <HostFunding id={id} justCreated={created === '1'} siteUrl={process.env.NEXT_PUBLIC_SITE_URL ?? ''} />;
}
