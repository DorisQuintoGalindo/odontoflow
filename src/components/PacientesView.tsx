import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronRight, ClipboardList, Search } from 'lucide-react';
import type {
  ExchangeRateInfo,
  Paciente,
  Servicio,
  ServicioHistorialItem,
} from '../types/clinic';
import { convertirPenAUsd } from '../utils/clinicRules';

interface PacientesViewProps {
  pacientes: Paciente[];
  servicios: Servicio[];
  exchangeRate: ExchangeRateInfo | null;
  authFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

export function PacientesView({
  pacientes,
  servicios,
  exchangeRate,
  authFetch,
}: PacientesViewProps) {
  const [search, setSearch] = useState('');
  const [selectedPacienteId, setSelectedPacienteId] = useState<number | null>(
    pacientes[0]?.id ?? null
  );
  const [historial, setHistorial] = useState<ServicioHistorialItem[]>([]);
  const [loadingHistorial, setLoadingHistorial] = useState(false);
  const [historialError, setHistorialError] = useState('');
  const [showTarifario, setShowTarifario] = useState(false);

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

  useEffect(() => {
    if (filtrados.length > 0 && !filtrados.some((p) => p.id === selectedPacienteId)) {
      setSelectedPacienteId(filtrados[0].id);
    }
  }, [filtrados, selectedPacienteId]);

  const selectedPaciente =
    pacientes.find((p) => p.id === selectedPacienteId) || null;

  useEffect(() => {
    if (!selectedPacienteId) {
      setHistorial([]);
      return;
    }
    let cancelled = false;
    setLoadingHistorial(true);
    setHistorialError('');
    authFetch(`/api/pacientes/${selectedPacienteId}/historial-servicios`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'No se pudo cargar el historial del paciente.');
        }
        return data as ServicioHistorialItem[];
      })
      .then((rows) => {
        if (!cancelled) {
          setHistorial(Array.isArray(rows) ? rows : []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setHistorial([]);
          setHistorialError((err as Error).message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHistorial(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedPacienteId, authFetch]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Lista de pacientes */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Directorio de Pacientes ({filtrados.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Selecciona un paciente para consultar su historial de servicios en Neon.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTarifario((v) => !v)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
              >
                {showTarifario ? 'Ocultar Tarifario' : 'Ver Tarifario'}
              </button>
            </div>

            <div className="relative">
              <label htmlFor="buscar-pacientes" className="sr-only">
                Buscar paciente
              </label>
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="buscar-pacientes"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre o DNI..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          {filtrados.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center border-t border-slate-100">
              No se encontraron pacientes con ese criterio.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 border-t border-slate-200">
              {filtrados.map((p) => {
                const isSelected = p.id === selectedPacienteId;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedPacienteId(p.id)}
                      aria-pressed={isSelected}
                      className={`w-full text-left py-3 px-3 rounded-lg transition-colors flex items-center justify-between gap-3 my-0.5 ${
                        isSelected
                          ? 'bg-teal-50/80 text-slate-900 ring-1 ring-teal-700/40'
                          : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-sm text-slate-900 truncate">
                          {p.nombres}
                        </div>
                        <div className="text-xs text-slate-500 font-mono-tabular mt-0.5">
                          DNI {p.dni} · Tel. {p.telefono}
                        </div>
                        {p.alergias && p.alergias.toLowerCase() !== 'ninguna reportada' && (
                          <div className="text-xs text-amber-800 font-medium mt-0.5">
                            Alergia: {p.alergias}
                          </div>
                        )}
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? 'text-teal-700' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Historial de servicios y atenciones clínicas del paciente seleccionado */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          {!selectedPaciente ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Selecciona un paciente del directorio para ver sus servicios y atenciones previas.
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Historial de Servicios · {selectedPaciente.nombres}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    DNI <span className="font-mono-tabular">{selectedPaciente.dni}</span> ·{' '}
                    Tel. <span className="font-mono-tabular">{selectedPaciente.telefono}</span> ·{' '}
                    {selectedPaciente.correo || 'Sin correo'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xs text-slate-500">Atenciones / Citas</span>
                  <p className="font-mono-tabular text-lg font-bold text-slate-900">
                    {historial.length}
                  </p>
                </div>
              </div>

              {selectedPaciente.alergias &&
                selectedPaciente.alergias.toLowerCase() !== 'ninguna reportada' && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <span>
                      Alerta clínica — Alergia registrada: <strong>{selectedPaciente.alergias}</strong>
                    </span>
                  </div>
                )}

              {loadingHistorial ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  Consultando historial clínico en Neon PostgreSQL...
                </div>
              ) : historialError ? (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
                  {historialError}
                </div>
              ) : historial.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  Este paciente aún no registra servicios ni atenciones previas.
                </div>
              ) : (
                <div className="space-y-3">
                  {historial.map((item) => (
                    <article
                      key={item.cita_id}
                      className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-sm text-slate-900">
                            {item.servicio_nombre}
                          </h3>
                          <p className="text-xs text-slate-500">
                            <span className="font-mono-tabular">{item.fecha_atencion}</span> ·{' '}
                            <span className="font-mono-tabular">{item.hora}</span> ·{' '}
                            <span className="font-mono-tabular">{item.codigo_cita}</span> ·{' '}
                            {item.odontologo_nombre}
                          </p>
                        </div>
                        <div className="text-left sm:text-right shrink-0">
                          <div className="font-mono-tabular text-sm font-bold text-slate-900">
                            S/ {Number(item.monto_pen).toFixed(2)}
                          </div>
                          <div className="text-xs text-slate-600">
                            {item.estado_cita} · {item.estado_pago}
                            {item.numero_comprobante ? ` (${item.numero_comprobante})` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-200/80 text-xs space-y-1">
                        <div>
                          <span className="font-semibold text-slate-700">Pieza(s) tratada(s): </span>
                          {item.piezas && item.piezas.length > 0 ? (
                            <span className="font-mono-tabular text-teal-800 font-medium">
                              {item.piezas
                                .map((pz) => `#${pz.pieza} (${pz.condicion})`)
                                .join(' · ')}
                            </span>
                          ) : (
                            <span className="text-slate-500">Atención general / Sin pieza específica</span>
                          )}
                        </div>

                        {item.diagnostico ? (
                          <>
                            <div>
                              <span className="font-semibold text-slate-700">Diagnóstico: </span>
                              <span className="text-slate-800">{item.diagnostico}</span>
                            </div>
                            {item.tratamiento_realizado && (
                              <div>
                                <span className="font-semibold text-slate-700">Tratamiento: </span>
                                <span className="text-slate-800">{item.tratamiento_realizado}</span>
                              </div>
                            )}
                            {item.observaciones && (
                              <div>
                                <span className="font-semibold text-slate-700">Nota clínica: </span>
                                <span className="text-slate-700">{item.observaciones}</span>
                              </div>
                            )}
                            {item.receta && (
                              <div>
                                <span className="font-semibold text-slate-700">Receta: </span>
                                <span className="text-slate-700">{item.receta}</span>
                              </div>
                            )}
                          </>
                        ) : (
                          <p className="text-slate-500 italic">
                            Cita en estado "{item.estado_cita}" aún sin evolución clínica registrada.
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Tarifario de referencia (visible bajo demanda) */}
      {showTarifario && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Tarifario de Servicios Odontológicos
            </h2>
            <p className="text-xs text-slate-500">
              Precios base en soles con referencia en dólares (TC {tasa.toFixed(4)}).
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
      )}
    </div>
  );
}
