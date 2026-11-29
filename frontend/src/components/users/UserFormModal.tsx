import { X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { AlertBanner } from '../ui/AlertBanner';
import { getErrorMessage } from '../../services/httpClient';
import { usersApi } from '../../services/users.api';
import { UserPublic, UserRole } from '../../types/api';

interface UserFormModalProps {
  isOpen: boolean;
  editingUser: UserPublic | null;
  currentAdminId: number | null;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

export function UserFormModal({
  isOpen,
  editingUser,
  currentAdminId,
  onClose,
  onSaved,
}: UserFormModalProps) {
  const [nombre, setNombre] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState<UserRole>('CAJERO');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditingSelf = Boolean(editingUser && currentAdminId === editingUser.id);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingUser) {
      setNombre(editingUser.nombre);
      setUsername(editingUser.username);
      setRol(editingUser.rol);
      setPassword('');
    } else {
      setNombre('');
      setUsername('');
      setRol('CAJERO');
      setPassword('');
    }
  }, [isOpen, editingUser]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !submitting) {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (editingUser) {
        const updated = await usersApi.update(editingUser.id, {
          nombre: nombre.trim(),
          username: username.trim(),
          rol,
          ...(password.trim().length > 0 ? { password } : {}),
        });
        await onSaved(`Usuario "${updated.username}" actualizado correctamente.`);
      } else {
        const created = await usersApi.create({
          nombre: nombre.trim(),
          username: username.trim(),
          password,
          rol,
        });
        await onSaved(`Usuario "${created.username}" (${created.rol}) creado correctamente.`);
      }
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 id="user-modal-title" className="text-sm font-bold text-[#0F172A]">
              {editingUser ? `Editar Usuario: @${editingUser.username}` : 'Registrar Nuevo Usuario'}
            </h2>
            <p className="text-[11px] text-[#64748B]">
              Control de acceso por roles (ADMIN / CAJERO)
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} autoComplete="off" className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nombre completo *
              </label>
              <input
                type="text"
                autoComplete="off"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. María González"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nombre de usuario *
              </label>
              <input
                type="text"
                autoComplete="off"
                name="puntolocal_new_username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ej. cajero2"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Rol *</label>
              <select
                value={rol}
                disabled={isEditingSelf}
                onChange={(e) => setRol(e.target.value as UserRole)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-[#0F172A] focus:border-[#4F46E5] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
              >
                <option value="CAJERO">CAJERO (Ventas POS y turno)</option>
                <option value="ADMIN">ADMIN (Control total)</option>
              </select>
              {isEditingSelf && (
                <p className="mt-1 text-[11px] text-slate-500">
                  No puedes cambiar tu propio rol de administrador.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {editingUser ? 'Nueva contraseña (opcional)' : 'Contraseña (mín. 6 caracteres) *'}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                name="puntolocal_new_password"
                minLength={editingUser ? undefined : 6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  editingUser
                    ? 'Déjalo vacío para conservar la contraseña actual'
                    : 'Mínimo 6 caracteres'
                }
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
                required={!editingUser}
              />
            </div>
          </div>

          <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA] disabled:opacity-60"
            >
              {submitting
                ? 'Guardando...'
                : editingUser
                  ? 'Guardar Cambios'
                  : 'Crear Usuario'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
