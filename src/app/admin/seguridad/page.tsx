import { getUser, requireAdmin } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { ChangePasswordForm } from './ChangePasswordForm';

export const dynamic = 'force-dynamic';

export default async function AdminSeguridadPage() {
  try {
    await requireAdmin();
  } catch {
    redirect('/login');
  }

  const user = await getUser();
  if (!user) {
    redirect('/login');
  }

  return (
    <div className="max-w-xl mx-auto py-4">
      <div className="mb-6 flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
          <KeyRound className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-black tracking-tight">Seguridad de la Cuenta</h1>
          <p className="text-sm text-zinc-400">
            Cambiá la contraseña de acceso al Panel de Administración.
          </p>
        </div>
      </div>

      <div className="rounded-3xl bg-zinc-950/90 border border-zinc-800 p-6 sm:p-8 shadow-xl">
        <ChangePasswordForm userEmail={user.email || ''} />
      </div>
    </div>
  );
}
