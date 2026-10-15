'use client';
import { useRouter } from 'next/navigation';
import { browserClient } from '@/lib/supabase/browser';

export default function LogoutButton() {
  const router = useRouter();
  return (
    <button className="linkbtn" onClick={async () => { await browserClient().auth.signOut(); router.replace('/'); router.refresh(); }}>
      로그아웃
    </button>
  );
}
