import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { ExchangeRateInfo, Paciente, Servicio } from '../types/clinic';
import { convertirPenAUsd } from '../utils/clinicRules';

interface PacientesViewProps {
  pacientes: Paciente[];
  servicios: Servicio[];
  exchangeRate: ExchangeRateInfo | null;
}

export function PacientesView({ pacientes, servicios, exchangeRate }: PacientesViewProps) {
  const [search, setSearch] = useState('');
  const tasa = exchangeRate?.rate || 0.268;

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pacientes;
    return pacientes.filter(
      (p) =>
        p.nombres.toLowerCase().includes(q) ||
        p.dni.includes(q) ||
        p.telefono.includes(q)
    );
  }, [pacientes, search]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Directorio de pacientes */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Directorio de Pacientes ({filtrados.length})
            </h2>
            <p className="text-xs text-slate-500">Registro unificado de pacientes y alergias reportadas.</p>
          </div>

          <div className="relative w-full sm:w-64">
            <label htmlFor="buscar-pacientes" className="sr-only">
              Buscar paciente
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="buscar-pacientes"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nombre o DNI..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>

        <div className="overflow-x-auto border-t border-slate-200">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-3 px-3">DNI</th>
                <th className="py-3 px-3">Paciente</th>
                <th className="py-3 px-3">Contacto</th>
                <th className="py-3 px-3">Alergias</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtrados.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-3 font-mono-tabular text-slate-900">{p.dni}</td>
                  <td className="py-3 px-3 font-medium text-slate-900">{p.nombres}</td>
                  <td className="py-3 px-3 text-xs text-slate-600">
                    <div className="font-mono-tabular">{p.telefono}</div>
                    <div>{p.correo || 'Sin correo'}</div>
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-700">{p.alergias}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tarifario de servicios */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Tarifario de Servicios Odontológicos
          </h2>
          <p className="text-xs text-slate-500">
            Precios base en soles con referencia automática en dólares (TC {tasa.toFixed(4)}).
          </p>
        </div>

        <div className="overflow-x-auto border-t border-slate-200">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-3 px-2">Servicio</th>
                <th className="py-3 px-2 text-right">PEN</th>
                <th className="py-3 px-2 text-right">USD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {servicios.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 px-2">
                    <div className="font-medium text-slate-900">{s.nombre}</div>
                    <div className="text-xs text-slate-500">
                      {s.categoria} · {s.duracion_min} min
                    </div>
                  </td>
                  <td className="py-3 px-2 text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                    S/ {Number(s.precio_pen).toFixed(2)}
                  </td>
                  <td className="py-3 px-2 text-right font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                    $ {convertirPenAUsd(s.precio_pen, tasa).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
