import AdminPanel from '@/components/AdminPanel';
import { isAdmin } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  return <AdminPanel initialAuthed={await isAdmin()} />;
}
