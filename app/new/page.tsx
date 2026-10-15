import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/supabase/server';
import NewFundingForm from '@/components/NewFundingForm';

export const dynamic = 'force-dynamic';

export default async function NewPage() {
  if (!(await currentUser())) redirect('/login?next=/new');
  return <NewFundingForm />;
}
