import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Calendar, CheckCircle2, ClipboardList, Receipt } from 'lucide-react';
import type {
  AuthUser,
  Cita,
  HolidayInfo,
  Pago,
  Servicio,
  Usuario,
} from '../types/clinic';

interface PortalPacienteViewProps {
  user: AuthUser;
  odontologos: Usuario[];
  servicios: Servicio[];
  feriados: HolidayInfo[];
  citas: Cita[];
  pagos: Pago[];
  loading: boolean;
  onBookCita: (payload: {
    odontologo_id: number;
    servicio_id: number;
    fecha: string;
    hora: string;
    motivo: string;
  }) => Promise<Cita>;
  onViewReceipt: (pago: Pago) => void;
}

const HORAS_PORTAL = ['09:00', '10:00', '11:00', '15:00', '16:00', '17:00'];

export function PortalPacienteView({
  user,
  odontologos,
  servicios,
  feriados,
  citas,
  pagos,
  loading,
  onBookCita,
  onViewReceipt,
}: PortalPacienteViewProps) {
  const hoy = new Date().toISOString().slice(0, 10);
  const [modoPortal, setModoPortal] = useState<'reservar' | 'citas'>('reservar');

  const [odontologoId, setOdontologoId] = useState<number>(odontologos[0]?.id || 1);
  const [servicioId, setServicioId] = useState<number>(servicios[0]?.id || 1);
  const [fecha, setFecha] = useState(hoy);
  const [hora, setHora] = useState('10:00');
  const [motivo, setMotivo] = useState('');

  const [bookingError, setBookingError] = useState('');
  const [bookedCita, setBookedCita] = useState<Cita | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (odontologos.length > 0 && !odontologos.some((o) => o.id === odontologoId)) {
      setOdontologoId(odontologos[0].id);
    }
  }, [odontologos, odontologoId]);

  useEffect(() => {
    if (servicios.length > 0 && !servicios.some((s) => s.id === servicioId)) {
      setServicioId(servicios[0].id);
    }
  }, [servicios, servicioId]);

  const primerNombre = user.nombre.split(' ')[0] || user.nombre;
  const feriadoMatch = feriados.find((f) => f.date === fecha);
  const pagados = pagos.filter((p) => p.estado === 'Pagado');

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    setBookingError('');
    setBookedCita(null);
    setSubmitting(true);
    try {
      const nueva = await onBookCita({
        odontologo_id: odontologoId || odontologos[0]?.id || 1,
        servicio_id: servicioId || servicios[0]?.id || 1,
        fecha,
        hora,
        motivo: motivo.trim() || 'Reserva desde Portal del Paciente',
      });
      setBookedCita(nueva);
      setMotivo('');
    } catch (err) {
      setBookingError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-5">
      {/* Saludo personalizado basado en la sesión autenticada */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-bold text-slate-900">
            Hola, {primerNombre}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {user.nombre} · DNI <span className="font-mono-tabular">{user.dni}</span>
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-xs text-slate-500">Mis Citas</p>
          <p className="font-mono-tabular text-lg font-bold text-teal-700">{citas.length}</p>
        </div>
      </section>

      {/* Selector simple móvil-first: Agendar vs Mis Citas */}
      <div
        role="tablist"
        aria-label="Opciones del portal del paciente"
        className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={modoPortal === 'reservar'}
          onClick={() => setModoPortal('reservar')}
          className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-colors ${
            modoPortal === 'reservar'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Calendar className="w-4 h-4" aria-hidden="true" />
          <span>Agendar Cita</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={modoPortal === 'citas'}
          onClick={() => setModoPortal('citas')}
          className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-colors ${
            modoPortal === 'citas'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ClipboardList className="w-4 h-4" aria-hidden="true" />
          <span>Mis Citas ({citas.length})</span>
        </button>
      </div>

      {modoPortal === 'reservar' ? (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Agenda tu Próxima Cita
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Elige el tratamiento, el odontólogo y el horario de tu preferencia.
          </p>

          {bookedCita && (
            <div className="mt-4 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  Cita confirmada: <span className="font-mono-tabular">{bookedCita.codigo}</span>
                </p>
                <p className="text-xs mt-1">
                  {bookedCita.servicio_nombre} el{' '}
                  <span className="font-mono-tabular">
                    {bookedCita.fecha} a las {bookedCita.hora}
                  </span>{' '}
                  con {bookedCita.odontologo_nombre}.
                </p>
              </div>
            </div>
          )}

          {bookingError && (
            <div role="alert" className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
              {bookingError}
            </div>
          )}

          <form onSubmit={handleBook} className="mt-5 space-y-4">
            <div>
              <label htmlFor="portal-servicio" className="block text-xs font-medium text-slate-700 mb-1">
                ¿Qué atención necesitas? *
              </label>
              <select
                id="portal-servicio"
                value={servicioId}
                onChange={(e) => setServicioId(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-teal-700"
              >
                {servicios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre} — S/ {s.precio_pen.toFixed(2)} ({s.duracion_min} min)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="portal-odontologo" className="block text-xs font-medium text-slate-700 mb-1">
                Odontólogo *
              </label>
              <select
                id="portal-odontologo"
                value={odontologoId}
                onChange={(e) => setOdontologoId(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-teal-700"
              >
                {odontologos.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="portal-fecha" className="block text-xs font-medium text-slate-700 mb-1">
                  Fecha *
                </label>
                <input
                  id="portal-fecha"
                  type="date"
                  required
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label htmlFor="portal-hora" className="block text-xs font-medium text-slate-700 mb-1">
                  Horario *
                </label>
                <select
                  id="portal-hora"
                  value={hora}
                  onChange={(e) => setHora(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono-tabular bg-white focus:outline-none focus:border-teal-700"
                >
                  {HORAS_PORTAL.map((h) => (
                    <option key={h} value={h}>
                      {h} hrs
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {feriadoMatch && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                <span>
                  El {fecha} es feriado nacional en Perú ({feriadoMatch.localName}). Por favor verifica disponibilidad en recepción.
                </span>
              </div>
            )}

            <div>
              <label htmlFor="portal-motivo" className="block text-xs font-medium text-slate-700 mb-1">
                Motivo breve (Opcional)
              </label>
              <input
                id="portal-motivo"
                type="text"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ej. Limpieza dental o molestia en muela"
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-6 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold"
            >
              {submitting ? 'Confirmando Cita...' : 'Confirmar mi Cita'}
            </button>
          </form>
        </section>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Mis Citas y Comprobantes
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Historial personal de citas y boletas emitidas para DNI{' '}
              <span className="font-mono-tabular">{user.dni}</span>.
            </p>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500 py-6 text-center">Cargando tus citas...</p>
          ) : (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2">Citas Registradas</h3>
                {citas.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center border border-slate-200 rounded-lg">
                    Aún no tienes citas reservadas. Usa la pestaña Agendar Cita para reservar la primera.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {citas.map((c) => (
                      <li key={c.id} className="p-3 rounded-lg border border-slate-200 text-xs">
                        <div className="flex justify-between gap-2 font-medium text-slate-900">
                          <span>{c.servicio_nombre}</span>
                          <span className="font-mono-tabular text-teal-700 shrink-0">{c.estado}</span>
                        </div>
                        <div className="text-slate-500 font-mono-tabular mt-1">
                          {c.fecha} · {c.hora} · {c.codigo}
                        </div>
                        <div className="text-slate-600 mt-0.5">{c.odontologo_nombre}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2">Mis Boletas</h3>
                {pagados.length === 0 ? (
                  <p className="text-xs text-slate-500">Aún no tienes boletas emitidas.</p>
                ) : (
                  <ul className="space-y-2">
                    {pagados.map((p) => (
                      <li
                        key={p.id}
                        className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-mono-tabular font-semibold text-teal-700">
                            {p.numero_comprobante} · S/ {Number(p.monto_pen).toFixed(2)}
                          </div>
                          <div className="text-slate-600">{p.concepto}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onViewReceipt(p)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium shrink-0"
                        >
                          <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ver Boleta</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
