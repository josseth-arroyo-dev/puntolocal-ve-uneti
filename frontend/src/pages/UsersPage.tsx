import { Pencil, Power, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { SortableHeader } from '../components/ui/SortableHeader';
import { RoleBadge, StatusBadge } from '../components/ui/StatusBadge';
import { useTableSort } from '../components/ui/useTableSort';
import { UserFormModal } from '../components/users/UserFormModal';
import { useAuth } from '../context/useAuth';
import { getErrorMessage } from '../services/httpClient';
import { usersApi } from '../services/users.api';
import { UserPublic } from '../types/api';
import { formatDateTime } from '../utils/format';

type UserSortKey = 'nombre' | 'username' | 'rol' | 'activo' | 'created_at';

export function UsersPage() {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Modal de creación / edición
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserPublic | null>(null);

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

  const userAccessors = useMemo<
    Record<UserSortKey, (item: UserPublic) => string | number | boolean>
  >(
    () => ({
      nombre: (u) => u.nombre,
      username: (u) => u.username,
      rol: (u) => u.rol,
      activo: (u) => u.activo,
      created_at: (u) => new Date(u.created_at).getTime() || 0,
    }),
    [],
  );

  const {
    sortedItems: sortedUsers,
    sortKey,
    sortDirection,
    toggleSort,
  } = useTableSort(users, userAccessors, 'nombre', 'asc');

  function handleOpenCreate() {
    setEditingUser(null);
    setModalOpen(true);
  }

  function handleOpenEdit(target: UserPublic) {
    setEditingUser(target);
    setModalOpen(true);
  }

  async function handleModalSaved(message: string) {
    setFeedback(message);
    await loadUsers();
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
    <div className="flex flex-col gap-3.5 lg:h-full lg:overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[#0F172A]">
            Gestión de Usuarios y Roles
          </h1>
          <p className="text-xs text-[#64748B]">
            Administración de cuentas del comercio con control de acceso RBAC (ADMIN / CAJERO)
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F46E5] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#4338CA]"
        >
          <UserPlus className="h-3.5 w-3.5" />
          + Nuevo Usuario
        </button>
      </div>

      {error && (
        <div className="shrink-0">
          <AlertBanner type="error" message={error} onClose={() => setError(null)} />
        </div>
      )}
      {feedback && (
        <div className="shrink-0">
          <AlertBanner type="success" message={feedback} onClose={() => setFeedback(null)} />
        </div>
      )}

      {/* Tabla de usuarios */}
      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">Cargando usuarios...</p>
        ) : sortedUsers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No hay usuarios registrados"
              description="Crea el primer cajero o administrador con el botón + Nuevo Usuario."
            />
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50">
                <tr>
                  <SortableHeader
                    label="Nombre"
                    sortKey="nombre"
                    activeKey={sortKey}
                    direction={sortDirection}
                    onSort={toggleSort}
                  />
                  <SortableHeader
                    label="Usuario"
                    sortKey="username"
                    activeKey={sortKey}
                    direction={sortDirection}
                    onSort={toggleSort}
                  />
                  <SortableHeader
                    label="Rol"
                    sortKey="rol"
                    activeKey={sortKey}
                    direction={sortDirection}
                    onSort={toggleSort}
                    align="center"
                  />
                  <SortableHeader
                    label="Estado"
                    sortKey="activo"
                    activeKey={sortKey}
                    direction={sortDirection}
                    onSort={toggleSort}
                    align="center"
                  />
                  <SortableHeader
                    label="Fecha Alta"
                    sortKey="created_at"
                    activeKey={sortKey}
                    direction={sortDirection}
                    onSort={toggleSort}
                  />
                  <th className="px-4 py-2.5 text-right font-semibold text-[#64748B]">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedUsers.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                        {u.nombre}
                        {isSelf && (
                          <span className="ml-2 rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-semibold text-[#4338CA]">
                            Tú
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-700">@{u.username}</td>
                      <td className="px-4 py-2.5 text-center">
                        <RoleBadge role={u.rol} />
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <StatusBadge
                          label={u.activo ? 'Activo' : 'Inactivo'}
                          variant={u.activo ? 'emerald' : 'slate'}
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-600 tabular-nums">
                        {formatDateTime(u.created_at)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(u)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Pencil className="h-3 w-3" />
                            Editar
                          </button>
                          <button
                            type="button"
                            disabled={isSelf && u.activo}
                            onClick={() => void handleToggleStatus(u)}
                            className={`inline-flex items-center gap-1 rounded-lg border bg-white px-2.5 py-1 text-[11px] font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                              u.activo
                                ? 'border-red-200 text-red-700 hover:bg-red-50'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            <Power className="h-3 w-3" />
                            {u.activo ? 'Desactivar' : 'Activar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <UserFormModal
        isOpen={modalOpen}
        editingUser={editingUser}
        currentAdminId={currentUser?.id ?? null}
        onClose={() => setModalOpen(false)}
        onSaved={handleModalSaved}
      />
    </div>
  );
}
