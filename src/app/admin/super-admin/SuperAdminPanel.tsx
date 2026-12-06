'use client';

import { useState } from 'react';
import { Copy, Check, Eye, EyeOff, KeyRound, Mail, ShieldAlert, Save } from 'lucide-react';
import { ManagedAdminAccount, superAdminUpdateAdminCredentials } from '@/actions/admin-security';
import { showToast } from 'nextjs-toast-notify';

export function SuperAdminPanel({ initialAdmins }: { initialAdmins: ManagedAdminAccount[] }) {
  const [admins, setAdmins] = useState<ManagedAdminAccount[]>(initialAdmins);
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast.success('Copiado al portapapeles', { position: 'top-center', duration: 2000 });
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      showToast.error('No se pudo copiar', { position: 'top-center' });
    }
  };

  const toggleVisible = (id: string) => {
    setVisiblePasswords((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const startEdit = (admin: ManagedAdminAccount) => {
    setEditingId(admin.id);
    setEditEmail(admin.email);
    setEditPassword('');
  };

  const handleSave = async (userId: string) => {
    setIsSaving(true);
    try {
      const res = await superAdminUpdateAdminCredentials({
        userId,
        newEmail: editEmail.trim() || undefined,
        newPassword: editPassword.trim() || undefined,
      });

      if (!res.success) {
        showToast.error(res.error || 'Error al actualizar credenciales', { position: 'top-center' });
        return;
      }

      setAdmins((prev) =>
        prev.map((a) =>
          a.id === userId
            ? {
                ...a,
                email: editEmail.trim() || a.email,
                password: editPassword.trim() ? editPassword.trim() : a.password,
              }
            : a
        )
      );
      setEditingId(null);
      setEditPassword('');
      showToast.success('Credenciales actualizadas correctamente.', { position: 'top-center' });
    } catch {
      showToast.error('Error inesperado al guardar.', { position: 'top-center' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {admins.map((admin) => {
        const isEditing = editingId === admin.id;
        const isShown = Boolean(visiblePasswords[admin.id]);

        return (
          <div
            key={admin.id}
            className="rounded-3xl bg-zinc-950/90 border border-zinc-800 p-6 shadow-xl space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center border ${
                    admin.isSuperAdmin
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                      : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                  }`}
                >
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-white">{admin.fullName}</h2>
                    <span
                      className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                        admin.isSuperAdmin
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      }`}
                    >
                      {admin.isSuperAdmin ? 'Super Admin' : 'Admin Tienda'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">ID: {admin.id}</p>
                </div>
              </div>

              {!isEditing && (
                <button
                  type="button"
                  onClick={() => startEdit(admin)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold border border-zinc-700 transition-colors cursor-pointer"
                >
                  Editar email / contraseña
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Email */}
              <div className="p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" /> Email de acceso
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(admin.email, `email-${admin.id}`)}
                    className="text-zinc-400 hover:text-white p-1 cursor-pointer"
                    title="Copiar email"
                  >
                    {copiedKey === `email-${admin.id}` ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <p className="text-sm font-mono font-semibold text-white break-all">{admin.email}</p>
              </div>

              {/* Password */}
              <div className="p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" /> Contraseña
                  </span>
                  <div className="flex items-center gap-1">
                    {admin.password && (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleVisible(admin.id)}
                          className="text-zinc-400 hover:text-white p-1 cursor-pointer"
                          title={isShown ? 'Ocultar' : 'Mostrar'}
                        >
                          {isShown ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(admin.password!, `pass-${admin.id}`)}
                          className="text-zinc-400 hover:text-white p-1 cursor-pointer"
                          title="Copiar contraseña"
                        >
                          {copiedKey === `pass-${admin.id}` ? (
                            <Check className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {admin.password ? (
                  <p className="text-sm font-mono font-semibold text-emerald-300 break-all">
                    {isShown ? admin.password : '••••••••••••'}
                  </p>
                ) : (
                  <p className="text-xs text-zinc-500 italic">
                    Sin copia guardada (definí una nueva contraseña para visualizarla acá)
                  </p>
                )}
              </div>
            </div>

            {isEditing && (
              <div className="pt-4 border-t border-zinc-800 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-zinc-400 mb-1">Nuevo Email</label>
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-400 mb-1">
                      Nueva Contraseña (opcional)
                    </label>
                    <input
                      type="text"
                      value={editPassword}
                      onChange={(e) => setEditPassword(e.target.value)}
                      placeholder="Dejar vacío para no cambiar"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSave(admin.id)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-zinc-950 text-xs font-bold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Guardando...' : 'Guardar cambios'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
