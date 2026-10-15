import HomeChooser from '@/components/HomeChooser';
import { currentUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await currentUser();
  return <HomeChooser loggedIn={Boolean(user)} />;
}
