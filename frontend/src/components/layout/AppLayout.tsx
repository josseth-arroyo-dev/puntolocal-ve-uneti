import {
  AlertTriangle,
  BarChart3,
  Boxes,
  DollarSign,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  ShoppingCart,
  Store,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import { UserRole } from '../../types/api';
import { formatRate } from '../../utils/format';
import { RoleBadge } from '../ui/StatusBadge';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'CAJERO'] },
  { to: '/pos', label: 'Punto de Venta', icon: ShoppingCart, roles: ['ADMIN', 'CAJERO'] },
  { to: '/catalog', label: 'Catálogo y Precios', icon: Package, roles: ['ADMIN', 'CAJERO'] },
  { to: '/inventory', label: 'Inventario y Kardex', icon: Boxes, roles: ['ADMIN'] },
  { to: '/sales', label: 'Historial de Ventas', icon: Receipt, roles: ['ADMIN', 'CAJERO'] },
  { to: '/reports', label: 'Reportes y Cierre', icon: BarChart3, roles: ['ADMIN', 'CAJERO'] },
  { to: '/users', label: 'Usuarios', icon: Users, roles: ['ADMIN'] },
];

export function AppLayout() {
  const { user, appMode, currentRate, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNavItems = NAV_ITEMS.filter((item) =>
    user ? item.roles.includes(user.rol) : false,
  );

  return (
    <div className="print-unlock min-h-screen bg-[#F8FAFC] text-[#0F172A] lg:flex lg:h-screen lg:overflow-hidden">
      {/* Sidebar escritorio (#0F172A según DESIGN.md) */}
      <aside className="no-print hidden w-60 shrink-0 flex-col border-r border-slate-800 bg-[#0F172A] text-slate-100 lg:flex">
        <div className="flex h-14 items-center gap-3 border-b border-slate-800/80 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4F46E5] text-white shadow-sm">
            <Store className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">PuntoLocal VE</div>
            <div className="text-[11px] text-slate-400">POS e Inventario BCV</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#4F46E5] text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-3.5">
          <div className="mb-2.5 rounded-lg bg-slate-800/80 px-3 py-2 text-xs">
            <div className="truncate font-semibold text-white">{user?.nombre}</div>
            <div className="mt-1 flex items-center justify-between text-slate-400">
              <span className="font-mono text-[11px]">@{user?.username}</span>
              {user && <RoleBadge role={user.rol} />}
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Panel móvil */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 flex w-64 max-w-[80vw] flex-col bg-[#0F172A] text-slate-100">
            <div className="flex h-14 items-center justify-between border-b border-slate-800 px-4">
              <div className="flex items-center gap-2.5">
                <Store className="h-5 w-5 text-indigo-400" />
                <span className="text-sm font-bold text-white">PuntoLocal VE</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded p-1 text-slate-400 hover:text-white"
                aria-label="Cerrar menú"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                        isActive
                          ? 'bg-[#4F46E5] text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
            <div className="border-t border-slate-800 p-4">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contenido principal con altura fija en escritorio */}
      <div className="print-unlock flex min-w-0 flex-1 flex-col lg:h-screen lg:overflow-hidden">
        <header className="no-print flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-4 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Abrir menú"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-1 text-xs">
              <DollarSign className="h-3.5 w-3.5 text-[#4338CA]" />
              <span className="font-medium text-[#4338CA]">Tasa BCV:</span>
              <span className="font-bold tabular-nums text-[#0F172A]">
                {currentRate ? formatRate(currentRate.tasa_bs_por_usd) : 'Sin tasa'}
              </span>
              {currentRate && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    currentRate.origen_tipo === 'EXTERNA'
                      ? 'bg-[#4F46E5] text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {currentRate.origen_tipo === 'EXTERNA' ? 'BCV API' : 'Manual'}
                </span>
              )}
            </div>

            {currentRate?.esta_desactualizada && (
              <Link
                to="/"
                title={`Tasa del ${currentRate.fecha_referencia} (hoy VE: ${currentRate.fecha_hoy_ve}). Haz clic para actualizar en Dashboard.`}
                className="inline-flex items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-semibold text-[#92400E] transition hover:bg-amber-200/70"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Desactualizada ({currentRate.fecha_referencia})
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ring-1 ring-inset ${
                appMode === 'local'
                  ? 'bg-[#ECFDF5] text-[#059669] ring-[#A7F3D0]'
                  : 'bg-sky-50 text-sky-700 ring-sky-200'
              }`}
            >
              {appMode === 'local' ? (
                <>
                  <WifiOff className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Modo Local Offline</span>
                  <span className="sm:hidden">Local</span>
                </>
              ) : (
                <>
                  <Globe className="h-3.5 w-3.5" />
                  Demo Web
                </>
              )}
            </span>

            {user && (
              <div className="hidden items-center gap-2 md:flex">
                <span className="font-medium text-slate-700">{user.nombre}</span>
                <RoleBadge role={user.rol} />
              </div>
            )}
          </div>
        </header>

        <main className="print-unlock min-h-0 flex-1 overflow-y-auto p-4 lg:overflow-hidden sm:p-5">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
