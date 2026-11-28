import { useEffect, useState } from 'react';
import { CheckCircle2, Database, Store, WifiOff } from 'lucide-react';

interface HealthData {
  status: string;
  app_mode: 'local' | 'demo';
  database: string;
  timestamp: string;
}

interface HealthResponse {
  ok: boolean;
  message?: string;
  data?: HealthData;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export default function App() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/health`)
      .then(async (res) => {
        const payload = (await res.json()) as HealthResponse;
        if (!res.ok || !payload.ok || !payload.data) {
          throw new Error('No se pudo verificar el estado de la API');
        }
        if (active) {
          setHealth(payload.data);
        }
      })
      .catch(() => {
        if (active) {
          setError('API no disponible en este momento');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <section className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Store className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">PuntoLocal VE</h1>
            <p className="text-sm text-slate-600">
              POS, Inventario y Reportes Multimoneda (BCV)
            </p>
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-slate-600">
              <Database className="h-4 w-4" />
              Estado API / MySQL
            </span>
            {health ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {health.database} ({health.app_mode})
              </span>
            ) : error ? (
              <span className="rounded-full bg-red-50 px-2.5 py-0.5 font-medium text-red-700">
                {error}
              </span>
            ) : (
              <span className="text-slate-500">Verificando...</span>
            )}
          </div>

          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-slate-600">
              <WifiOff className="h-4 w-4" />
              Recursos visuales
            </span>
            <span className="font-medium text-slate-800">
              Tailwind CSS + Inter locales (0 CDNs)
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}
