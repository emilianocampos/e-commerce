'use server';

import { createAdminClient } from '@/lib/supabase-server';
import { getUser, requireAdmin, requireSuperAdmin, isSuperAdminEmail } from '@/lib/auth';
import { encryptAdminSecret, decryptAdminSecret } from '@/lib/admin-crypto';
import { revalidatePath } from 'next/cache';

export interface ManagedAdminAccount {
  id: string;
  email: string;
  fullName: string;
  isSuperAdmin: boolean;
  password: string | null;
  createdAt: string | null;
  lastSignInAt: string | null;
}

/**
 * Permite a cualquier administrador autenticado cambiar su propia contraseña desde el Admin Panel.
 * Sincroniza una copia cifrada con AES-256-GCM en app_metadata para auditoría/recuperación del Super Admin.
 */
export async function changeOwnAdminPassword(newPassword: string, confirmPassword: string) {
  await requireAdmin();
  const user = await getUser();

  if (!user) {
    return { success: false, error: 'No se encontró una sesión activa.' };
  }

  const trimmed = (newPassword || '').trim();
  if (trimmed.length < 6) {
    return { success: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
  }

  if (trimmed !== (confirmPassword || '').trim()) {
    return { success: false, error: 'Las contraseñas no coinciden.' };
  }

  try {
    const adminClient = createAdminClient();
    const { data: existingAuth } = await adminClient.auth.admin.getUserById(user.id);
    const currentAppMeta = existingAuth?.user?.app_metadata || {};

    const { error } = await adminClient.auth.admin.updateUserById(user.id, {
      password: trimmed,
      app_metadata: {
        ...currentAppMeta,
        encrypted_admin_secret: encryptAdminSecret(trimmed),
        password_updated_at: new Date().toISOString(),
      },
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath('/admin/seguridad');
    revalidatePath('/admin/super-admin');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Error al actualizar la contraseña.' };
  }
}

/**
 * Exclusivo para Super Admin: obtiene las cuentas con rol admin y sus credenciales actuales.
 */
export async function getSuperAdminManagedAdmins(): Promise<ManagedAdminAccount[]> {
  await requireSuperAdmin();
  const adminClient = createAdminClient();

  const { data: adminProfiles, error } = await adminClient
    .from('profiles')
    .select('id, email, full_name, role')
    .eq('role', 'admin');

  if (error || !adminProfiles) {
    return [];
  }

  const results: ManagedAdminAccount[] = [];

  for (const prof of adminProfiles) {
    const { data: authRes } = await adminClient.auth.admin.getUserById(prof.id);
    const authUser = authRes?.user;
    if (!authUser) continue;

    const encrypted = authUser.app_metadata?.encrypted_admin_secret;
    const decryptedPassword = typeof encrypted === 'string' ? decryptAdminSecret(encrypted) : null;

    results.push({
      id: authUser.id,
      email: authUser.email || prof.email || '',
      fullName: prof.full_name || 'Administrador',
      isSuperAdmin: isSuperAdminEmail(authUser.email),
      password: decryptedPassword,
      createdAt: authUser.created_at || null,
      lastSignInAt: authUser.last_sign_in_at || null,
    });
  }

  // Mostrar primero los admins de la tienda y luego el super admin
  results.sort((a, b) => Number(a.isSuperAdmin) - Number(b.isSuperAdmin));
  return results;
}

/**
 * Exclusivo para Super Admin: permite actualizar el email y/o contraseña de cualquier cuenta admin.
 */
export async function superAdminUpdateAdminCredentials(input: {
  userId: string;
  newEmail?: string;
  newPassword?: string;
}) {
  await requireSuperAdmin();

  const { userId, newEmail, newPassword } = input;
  if (!userId) {
    return { success: false, error: 'ID de usuario inválido.' };
  }

  const trimmedEmail = newEmail?.trim().toLowerCase();
  const trimmedPassword = newPassword?.trim();

  if (!trimmedEmail && !trimmedPassword) {
    return { success: false, error: 'Ingresá un nuevo email o una nueva contraseña.' };
  }

  if (trimmedPassword && trimmedPassword.length < 6) {
    return { success: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
  }

  try {
    const adminClient = createAdminClient();
    const { data: existingAuth, error: fetchErr } = await adminClient.auth.admin.getUserById(userId);
    if (fetchErr || !existingAuth?.user) {
      return { success: false, error: 'No se encontró el usuario en Supabase Auth.' };
    }

    const updatePayload: Record<string, any> = {};
    if (trimmedEmail && trimmedEmail !== existingAuth.user.email?.toLowerCase()) {
      updatePayload.email = trimmedEmail;
      updatePayload.email_confirm = true;
    }

    if (trimmedPassword) {
      updatePayload.password = trimmedPassword;
      updatePayload.app_metadata = {
        ...(existingAuth.user.app_metadata || {}),
        encrypted_admin_secret: encryptAdminSecret(trimmedPassword),
        password_updated_at: new Date().toISOString(),
      };
    }

    const { error: updateErr } = await adminClient.auth.admin.updateUserById(userId, updatePayload);
    if (updateErr) {
      return { success: false, error: updateErr.message };
    }

    if (trimmedEmail) {
      await adminClient
        .from('profiles')
        .update({ email: trimmedEmail })
        .eq('id', userId);
    }

    revalidatePath('/admin/super-admin');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Error al actualizar credenciales.' };
  }
}
