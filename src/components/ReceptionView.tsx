import { useMemo, useState } from 'react';
import { CreditCard, Mail, Search, UserCheck, XCircle } from 'lucide-react';
import type { AppointmentStatus, Cita } from '../types/clinic';

interface ReceptionViewProps {
  citas: Cita[];
  pendingPaymentsCount: number;
  loading: boolean;
  onChangeEstado: (citaId: number, estado: AppointmentStatus) => Promise<void>;
  onGoToCaja: () => void;
  onSendReminder: (citaId: number) => Promise<void>;
  onOpenNewCita: () => void;
}

const ESTADOS_FILTRO: Array<'Todas' | AppointmentStatus> = [
  'Todas',
  'Programada',
  'En Espera',
  'En Atencion',
  'Atendida',
  'Cancelada',
];

function getStatusStyle(estado: AppointmentStatus): string {
  switch (estado) {
    case 'En Espera':
      return 'text-amber-700 bg-amber-50 border-amber-200';
    case 'En Atencion':
      return 'text-teal-700 bg-teal-50 border-teal-200';
    case 'Atendida':
      return 'text-emerald-700 bg-emerald-50 border-emerald-200';
    case 'Cancelada':
      return 'text-red-700 bg-red-50 border-red-200';
    default:
      return 'text-slate-700 bg-slate-100 border-slate-200';
  }
}

export function ReceptionView({
  citas,
  pendingPaymentsCount,
  loading,
  onChangeEstado,
  onGoToCaja,
  onSendReminder,
  onOpenNewCita,
}: ReceptionViewProps) {
  const [search, setSearch] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState<'Todas' | AppointmentStatus>('Todas');
  const [busyId, setBusyId] = useState<number | null>(null);

  const hoy = new Date().toISOString().slice(0, 10);

  const resumen = useMemo(() => {
    const citasHoy = citas.filter((c) => c.fecha === hoy && c.estado !== 'Cancelada').length;
    const enEspera = citas.filter((c) => c.estado === 'En Espera').length;
    const proximas = citas.filter((c) => c.estado === 'Programada').length;
    return { citasHoy, enEspera, proximas, porCobrar: pendingPaymentsCount };
  }, [citas, hoy, pendingPaymentsCount]);

  const filtradas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return citas.filter((c) => {
      if (estadoFiltro !== 'Todas' && c.estado !== estadoFiltro) return false;
      if (!q) return true;
      return (
        (c.paciente_dni || '').includes(q) ||
        (c.paciente_nombre || '').toLowerCase().includes(q) ||
        c.codigo.toLowerCase().includes(q) ||
        (c.servicio_nombre || '').toLowerCase().includes(q)
      );
    });
  }, [citas, estadoFiltro, search]);

  const handleAction = async (citaId: number, fn: () => Promise<void>) => {
    setBusyId(citaId);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <section aria-label="Resumen de mostrador" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Citas de Hoy</p>
          <p className="font-mono-tabular text-2xl font-bold text-slate-900 mt-1">{resumen.citasHoy}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Próximas por Llegar</p>
          <p className="font-mono-tabular text-2xl font-bold text-slate-900 mt-1">{resumen.proximas}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">En Sala de Espera</p>
          <p className="font-mono-tabular text-2xl font-bold text-amber-700 mt-1">{resumen.enEspera}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-slate-500">Órdenes por Cobrar</p>
            <p className="font-mono-tabular text-2xl font-bold text-teal-700 mt-1">{resumen.porCobrar}</p>
          </div>
          {resumen.porCobrar > 0 && (
            <button
              type="button"
              onClick={onGoToCaja}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cobrar</span>
            </button>
          )}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <label htmlFor="buscar-citas" className="sr-only">
              Buscar paciente por DNI, nombre o código
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="buscar-citas"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Búsqueda rápida por DNI (ej. 45891234) o nombre..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filtrar citas por estado"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
          >
            {ESTADOS_FILTRO.map((estado) => (
              <button
                key={estado}
                type="button"
                role="tab"
                aria-selected={estadoFiltro === estado}
                onClick={() => setEstadoFiltro(estado)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  estadoFiltro === estado
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {estado}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Cargando agenda de mostrador...</div>
        ) : filtradas.length === 0 ? (
          <div className="py-12 text-center space-y-3 border-t border-slate-100">
            <p className="text-sm text-slate-600">No hay citas que coincidan con la búsqueda.</p>
            <button
              type="button"
              onClick={onOpenNewCita}
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium"
            >
              Registrar Nueva Cita
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-slate-200">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-3">Fecha y Hora</th>
                  <th className="py-3 px-3">Paciente / DNI</th>
                  <th className="py-3 px-3">Servicio y Doctor</th>
                  <th className="py-3 px-3">Estado</th>
                  <th className="py-3 px-3 text-right">Acciones de Recepción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtradas.map((cita) => {
                  const isBusy = busyId === cita.id;
                  return (
                    <tr key={cita.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <div className="font-mono-tabular font-semibold text-slate-900">
                          {cita.fecha} · {cita.hora}
                        </div>
                        <div className="font-mono-tabular text-xs text-slate-500 mt-0.5">{cita.codigo}</div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="font-medium text-slate-900">{cita.paciente_nombre}</div>
                        <div className="text-xs text-slate-500 font-mono-tabular mt-0.5">
                          DNI {cita.paciente_dni} · Tel. {cita.paciente_telefono}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="text-slate-900">{cita.servicio_nombre}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {cita.odontologo_nombre} ·{' '}
                          <span className="font-mono-tabular">S/ {Number(cita.servicio_precio || 0).toFixed(2)}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-xs font-medium ${getStatusStyle(
                            cita.estado
                          )}`}
                        >
                          {cita.estado}
                        </span>
                      </td>
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {cita.estado === 'Programada' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(cita.id, () => onChangeEstado(cita.id, 'En Espera'))}
                              aria-label={`Marcar en espera a ${cita.paciente_nombre}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium transition-colors"
                            >
                              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Recibir (En Espera)</span>
                            </button>
                          )}

                          {cita.estado === 'Programada' && (
                            <button
                              type="button"
                              disabled={isBusy || cita.recordatorio_enviado}
                              onClick={() => handleAction(cita.id, () => onSendReminder(cita.id))}
                              aria-label={`Enviar recordatorio a ${cita.paciente_nombre}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-100 disabled:opacity-50 text-slate-700 text-xs font-medium transition-colors"
                            >
                              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{cita.recordatorio_enviado ? 'Enviado' : 'Recordar'}</span>
                            </button>
                          )}

                          {cita.estado === 'Atendida' && (
                            <button
                              type="button"
                              onClick={onGoToCaja}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium"
                            >
                              <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Ver en Caja</span>
                            </button>
                          )}

                          {cita.estado !== 'Atendida' && cita.estado !== 'Cancelada' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(cita.id, () => onChangeEstado(cita.id, 'Cancelada'))}
                              aria-label={`Cancelar cita ${cita.codigo}`}
                              className="inline-flex items-center p-1.5 rounded-md border border-slate-200 hover:bg-red-50 hover:border-red-200 text-slate-500 hover:text-red-700 transition-colors"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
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
    </div>
  );
}