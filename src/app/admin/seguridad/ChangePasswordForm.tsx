'use client';

import { useState } from 'react';
import { Eye, EyeOff, KeyRound, CheckCircle2, Lock } from 'lucide-react';
import { changeOwnAdminPassword } from '@/actions/admin-security';
import { showToast } from 'nextjs-toast-notify';

export function ChangePasswordForm({ userEmail }: { userEmail: string }) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedOk(false);

    if (newPassword.trim().length < 6) {
      showToast.error('La contraseña debe tener al menos 6 caracteres.', { position: 'top-center' });
      return;
    }

    if (newPassword.trim() !== confirmPassword.trim()) {
      showToast.error('Las contraseñas no coinciden.', { position: 'top-center' });
      return;
    }

    setIsSaving(true);
    try {
      const res = await changeOwnAdminPassword(newPassword, confirmPassword);
      if (!res.success) {
        showToast.error(res.error || 'No se pudo actualizar la contraseña.', { position: 'top-center' });
        return;
      }

      setSavedOk(true);
      setNewPassword('');
      setConfirmPassword('');
      showToast.success('Contraseña actualizada correctamente.', { position: 'top-center' });
    } catch {
      showToast.error('Ocurrió un error al guardar la contraseña.', { position: 'top-center' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
          Cuenta actual
        </label>
        <div className="px-4 py-3 rounded-xl bg-zinc-900/70 border border-zinc-800 text-sm font-semibold text-zinc-200">
          {userEmail}
        </div>
      </div>

      <div>
        <label htmlFor="newPassword" className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
          Nueva contraseña
        </label>
        <div className="relative">
          <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="newPassword"
            type={showNew ? 'text' : 'password'}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            required
            minLength={6}
            className="w-full pl-10 pr-11 py-3 rounded-xl bg-zinc-900 border border-zinc-700 text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-emerald-500"
          />
          <button
            type="button"
            onClick={() => setShowNew((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
            aria-label="Mostrar u ocultar nueva contraseña"
          >
            {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div>
        <label htmlFor="confirmPassword" className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
          Confirmar nueva contraseña
        </label>
        <div className="relative">
          <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="confirmPassword"
            type={showConfirm ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Repetí la nueva contraseña"
            required
            minLength={6}
            className="w-full pl-10 pr-11 py-3 rounded-xl bg-zinc-900 border border-zinc-700 text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-emerald-500"
          />
          <button
            type="button"
            onClick={() => setShowConfirm((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
            aria-label="Mostrar u ocultar confirmación"
          >
            {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {savedOk && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Tu contraseña se actualizó correctamente.</span>
        </div>
      )}

      <button
        type="submit"
        disabled={isSaving}
        className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-zinc-950 font-bold text-sm transition-colors cursor-pointer"
      >
        <KeyRound className="w-4 h-4" />
        <span>{isSaving ? 'Guardando...' : 'Cambiar contraseña'}</span>
      </button>
    </form>
  );
}
