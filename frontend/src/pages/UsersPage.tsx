import { Power, UserPlus } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { RoleBadge, StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/useAuth';
import { getErrorMessage } from '../services/httpClient';
import { usersApi } from '../services/users.api';
import { UserPublic, UserRole } from '../types/api';
import { formatDateTime } from '../utils/format';

export function UsersPage() {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Formulario inline de creación
  const [nombre, setNombre] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState<UserRole>('CAJERO');
  const [submitting, setSubmitting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await usersApi.list();
      setUsers(list);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSubmitting(true);
    try {
      const created = await usersApi.create({
        nombre: nombre.trim(),
        username: username.trim(),
        password,
        rol,
      });
      setNombre('');
      setUsername('');
      setPassword('');
      setRol('CAJERO');
      setFeedback(`Usuario "${created.username}" (${created.rol}) creado correctamente.`);
      await loadUsers();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(target: UserPublic) {
    setError(null);
    setFeedback(null);
    try {
      const updated = await usersApi.updateStatus(target.id, !target.activo);
      setFeedback(
        `Usuario "${updated.username}" ${updated.activo ? 'activado' : 'desactivado'} correctamente.`,
      );
      await loadUsers();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Gestión de Usuarios y Roles</h1>
        <p className="text-xs text-slate-600">
          Administración de cuentas del comercio con control de acceso RBAC (ADMIN / CAJERO)
        </p>
      </div>

      {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
      {feedback && (
        <AlertBanner type="success" message={feedback} onClose={() => setFeedback(null)} />
      )}

      {/* Formulario inline de creación */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Registrar Nuevo Usuario</h2>
        </div>

        <form onSubmit={handleCreateUser} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Nombre completo *"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            required
          />
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Usuario (ej. cajero2) *"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            required
          />
          <input
            type="password"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Contraseña (mín. 6) *"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            required
          />
          <select
            value={rol}
            onChange={(e) => setRol(e.target.value as UserRole)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="CAJERO">Rol: CAJERO</option>
            <option value="ADMIN">Rol: ADMIN</option>
          </select>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {submitting ? 'Creando...' : 'Crear Usuario'}
          </button>
        </form>
      </section>

      {/* Tabla de usuarios */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">Cargando usuarios...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Nombre</th>
                  <th className="px-4 py-3 font-semibold">Usuario</th>
                  <th className="px-4 py-3 text-center font-semibold">Rol</th>
                  <th className="px-4 py-3 text-center font-semibold">Estado</th>
                  <th className="px-4 py-3 font-semibold">Fecha Alta</th>
                  <th className="px-4 py-3 text-right font-semibold">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {u.nombre}
                        {isSelf && (
                          <span className="ml-2 text-[11px] font-normal text-indigo-600">
                            (Tú)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">@{u.username}</td>
                      <td className="px-4 py-3 text-center">
                        <RoleBadge role={u.rol} />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge
                          label={u.activo ? 'Activo' : 'Inactivo'}
                          variant={u.activo ? 'emerald' : 'slate'}
                        />
                      </td>
                      <td className="px-4 py-3 text-slate-600">{formatDateTime(u.created_at)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={isSelf && u.activo}
                          onClick={() => void handleToggleStatus(u)}
                          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                            u.activo
                              ? 'border-red-200 text-red-700 hover:bg-red-50'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          <Power className="h-3 w-3" />
                          {u.activo ? 'Desactivar' : 'Activar'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
