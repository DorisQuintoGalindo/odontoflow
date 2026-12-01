import { useState, type FormEvent } from 'react';
import { AlertTriangle, Calendar, CheckCircle2, Receipt, Search } from 'lucide-react';
import type { Cita, HolidayInfo, Paciente, Pago, Servicio, Usuario } from '../types/clinic';

interface PortalPacienteViewProps {
  odontologos: Usuario[];
  servicios: Servicio[];
  feriados: HolidayInfo[];
  onCitaBooked: () => Promise<void>;
  onViewReceipt: (pago: Pago) => void;
}

const HORAS_PORTAL = ['09:00', '10:00', '11:00', '15:00', '16:00', '17:00'];

export function PortalPacienteView({
  odontologos,
  servicios,
  feriados,
  onCitaBooked,
  onViewReceipt,
}: PortalPacienteViewProps) {
  const hoy = new Date().toISOString().slice(0, 10);
  const [modoPortal, setModoPortal] = useState<'reservar' | 'consultar'>('reservar');

  const [dni, setDni] = useState('');
  const [dniVerificado, setDniVerificado] = useState<{
    checkedDni: string;
    registrado: boolean;
    nombreSaludo?: string;
  } | null>(null);
  const [checkingDni, setCheckingDni] = useState(false);

  const [nombres, setNombres] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [odontologoId, setOdontologoId] = useState<number>(odontologos[0]?.id || 1);
  const [servicioId, setServicioId] = useState<number>(servicios[0]?.id || 1);
  const [fecha, setFecha] = useState(hoy);
  const [hora, setHora] = useState('10:00');
  const [motivo, setMotivo] = useState('');

  const [bookingError, setBookingError] = useState('');
  const [bookedCita, setBookedCita] = useState<Cita | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [lookupDni, setLookupDni] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupResult, setLookupResult] = useState<{
    paciente: Paciente;
    citas: Cita[];
    pagos: Pago[];
  } | null>(null);

  const feriadoMatch = feriados.find((f) => f.date === fecha);
  const necesitaDatosNuevos =
    dniVerificado !== null &&
    dniVerificado.checkedDni === dni.trim() &&
    !dniVerificado.registrado;

  const verificarDni = async (valorDni: string) => {
    const limpio = valorDni.trim();
    if (!/^\d{8,12}$/.test(limpio)) {
      setDniVerificado(null);
      return;
    }
    setCheckingDni(true);
    setBookingError('');
    try {
      const res = await fetch(`/api/portal/verificar-dni/${encodeURIComponent(limpio)}`);
      const data = await res.json();
      if (res.ok) {
        setDniVerificado({
          checkedDni: limpio,
          registrado: Boolean(data.registrado),
          nombreSaludo: data.nombre_saludo,
        });
      }
    } catch {
      setDniVerificado(null);
    } finally {
      setCheckingDni(false);
    }
  };

  const handleDniChange = (val: string) => {
    setDni(val);
    const limpio = val.trim();
    if (/^\d{8}$/.test(limpio)) {
      void verificarDni(limpio);
    } else if (dniVerificado && dniVerificado.checkedDni !== limpio) {
      setDniVerificado(null);
    }
  };

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    setBookingError('');
    setBookedCita(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/portal/reservar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dni: dni.trim(),
          nombres: nombres.trim(),
          telefono: telefono.trim(),
          correo: correo.trim(),
          odontologo_id: odontologoId || odontologos[0]?.id || 1,
          servicio_id: servicioId || servicios[0]?.id || 1,
          fecha,
          hora,
          motivo: motivo.trim() || 'Reserva desde autoservicio web',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (String(data.error || '').includes('primera visita')) {
          setDniVerificado({ checkedDni: dni.trim(), registrado: false });
        }
        throw new Error(data.error || 'No se pudo confirmar tu reserva.');
      }
      setBookedCita(data);
      await onCitaBooked();
      setMotivo('');
    } catch (err) {
      setBookingError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setLookupLoading(true);
    try {
      const res = await fetch(`/api/pacientes/dni/${encodeURIComponent(lookupDni.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se encontraron citas con ese DNI.');
      }
      setLookupResult(data);
    } catch (err) {
      setLookupResult(null);
      setLookupError((err as Error).message);
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-5">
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
          aria-selected={modoPortal === 'consultar'}
          onClick={() => setModoPortal('consultar')}
          className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-colors ${
            modoPortal === 'consultar'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Search className="w-4 h-4" aria-hidden="true" />
          <span>Mis Citas y Boletas</span>
        </button>
      </div>

      {modoPortal === 'reservar' ? (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Agenda tu Cita con tu DNI
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Ingresa tu DNI, elige tu tratamiento y confirma tu horario en segundos.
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
              <label htmlFor="portal-dni" className="block text-xs font-medium text-slate-700 mb-1">
                Tu Número de DNI *
              </label>
              <div className="flex gap-2">
                <input
                  id="portal-dni"
                  type="text"
                  required
                  maxLength={12}
                  value={dni}
                  onChange={(e) => handleDniChange(e.target.value)}
                  placeholder="Ej. 72485190"
                  className="flex-1 px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:outline-none focus:border-teal-700"
                />
                <button
                  type="button"
                  onClick={() => void verificarDni(dni)}
                  disabled={checkingDni}
                  className="px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  {checkingDni ? 'Verificando...' : 'Verificar'}
                </button>
              </div>
              {dniVerificado?.registrado && dniVerificado.checkedDni === dni.trim() && (
                <p className="text-xs text-emerald-700 mt-1.5 font-medium">
                  Hola {dniVerificado.nombreSaludo}, ya estás registrado. Solo elige tu servicio y horario.
                </p>
              )}
              {necesitaDatosNuevos && (
                <p className="text-xs text-slate-600 mt-1.5">
                  Primera visita detectada: completa tu nombre y celular por única vez.
                </p>
              )}
            </div>

            {necesitaDatosNuevos && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-lg bg-slate-50 border border-slate-200">
                <div>
                  <label htmlFor="portal-nombres" className="block text-xs font-medium text-slate-700 mb-1">
                    Nombre y Apellido *
                  </label>
                  <input
                    id="portal-nombres"
                    type="text"
                    required
                    value={nombres}
                    onChange={(e) => setNombres(e.target.value)}
                    placeholder="Tu nombre completo"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label htmlFor="portal-telefono" className="block text-xs font-medium text-slate-700 mb-1">
                    Celular / WhatsApp *
                  </label>
                  <input
                    id="portal-telefono"
                    type="tel"
                    required
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="9XXXXXXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono-tabular focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="portal-correo" className="block text-xs font-medium text-slate-700 mb-1">
                    Correo (Opcional para recordatorios)
                  </label>
                  <input
                    id="portal-correo"
                    type="email"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    placeholder="nombre@correo.pe"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
            )}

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
                placeholder="Ej. Limpieza o dolor en muela"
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
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Consulta tus Citas y Boletas
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Ingresa tu DNI para ver únicamente tus reservas y comprobantes emitidos.
            </p>
          </div>

          <form onSubmit={handleLookup} className="flex gap-2">
            <label htmlFor="lookup-dni" className="sr-only">
              DNI para consultar mis citas
            </label>
            <input
              id="lookup-dni"
              type="text"
              required
              value={lookupDni}
              onChange={(e) => setLookupDni(e.target.value)}
              placeholder="Ingresa tu DNI (ej. 72485190)"
              className="flex-1 px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:outline-none focus:border-teal-700"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium whitespace-nowrap"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>{lookupLoading ? 'Buscando...' : 'Consultar'}</span>
            </button>
          </form>

          {lookupError && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-lg">
              {lookupError}
            </p>
          )}

          {lookupResult && (
            <div className="space-y-4 pt-3 border-t border-slate-200 text-sm">
              <div>
                <p className="font-semibold text-slate-900">{lookupResult.paciente.nombres}</p>
                <p className="text-xs text-slate-500 font-mono-tabular">
                  DNI {lookupResult.paciente.dni}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2">Mis Citas</h3>
                {lookupResult.citas.length === 0 ? (
                  <p className="text-xs text-slate-500">Sin citas registradas.</p>
                ) : (
                  <ul className="space-y-2">
                    {lookupResult.citas.map((c) => (
                      <li key={c.id} className="p-3 rounded-lg border border-slate-200 text-xs">
                        <div className="flex justify-between font-medium text-slate-900">
                          <span>{c.servicio_nombre}</span>
                          <span className="font-mono-tabular text-teal-700">{c.estado}</span>
                        </div>
                        <div className="text-slate-500 font-mono-tabular mt-1">
                          {c.fecha} · {c.hora} · {c.odontologo_nombre}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2">Mis Boletas</h3>
                {lookupResult.pagos.filter((p) => p.estado === 'Pagado').length === 0 ? (
                  <p className="text-xs text-slate-500">Aún no tienes boletas emitidas.</p>
                ) : (
                  <ul className="space-y-2">
                    {lookupResult.pagos
                      .filter((p) => p.estado === 'Pagado')
                      .map((p) => (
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