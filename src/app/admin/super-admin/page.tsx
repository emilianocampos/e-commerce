import { requireSuperAdmin } from '@/lib/auth';
import { getSuperAdminManagedAdmins } from '@/actions/admin-security';
import { redirect } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { SuperAdminPanel } from './SuperAdminPanel';

export const dynamic = 'force-dynamic';

export default async function SuperAdminPage() {
  try {
    await requireSuperAdmin();
  } catch {
    redirect('/admin');
  }

  const admins = await getSuperAdminManagedAdmins();

  return (
    <div className="max-w-4xl mx-auto py-4">
      <div className="mb-6 flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-black tracking-tight">Super Admin — Credenciales</h1>
          <p className="text-sm text-zinc-400">
            Acceso exclusivo de Super Administrador para visualizar y gestionar los accesos del Panel Admin.
          </p>
        </div>
      </div>

      <SuperAdminPanel initialAdmins={admins} />
    </div>
  );
}
