import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Award,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Gift,
  MessageCircle,
  Receipt,
  Stethoscope,
} from 'lucide-react';
import {
  PREMIOS_CATALOGO,
  SINTOMAS_COTIZADOR,
  type SintomaCotizadorItem,
} from '../config/clinicConfig';
import type {
  AuthUser,
  CanjePremio,
  Cita,
  GamificacionPaciente,
  HolidayInfo,
  Pago,
  Servicio,
  Usuario,
} from '../types/clinic';
import {
  buildGoogleCalendarUrl,
  buildWhatsAppReceiptUrl,
  calcularNivelSalud,
} from '../utils/clinicRules';

interface PortalPacienteViewProps {
  user: AuthUser;
  odontologos: Usuario[];
  servicios: Servicio[];
  feriados: HolidayInfo[];
  citas: Cita[];
  pagos: Pago[];
  gamificacion: GamificacionPaciente | null;
  loading: boolean;
  onBookCita: (payload: {
    odontologo_id: number;
    servicio_id: number;
    fecha: string;
    hora: string;
    motivo: string;
  }) => Promise<Cita>;
  onRedeemReward: (premioId: string) => Promise<CanjePremio>;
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
  gamificacion,
  loading,
  onBookCita,
  onRedeemReward,
  onViewReceipt,
}: PortalPacienteViewProps) {
  const hoy = new Date().toISOString().slice(0, 10);
  const [modoPortal, setModoPortal] = useState<'reservar' | 'citas' | 'racha'>('reservar');

  const [sintomaSeleccionado, setSintomaSeleccionado] = useState<SintomaCotizadorItem | null>(null);
  const [servicioConfirmadoBanner, setServicioConfirmadoBanner] = useState('');

  const [odontologoId, setOdontologoId] = useState<number>(odontologos[0]?.id || 1);
  const [servicioId, setServicioId] = useState<number>(servicios[0]?.id || 1);
  const [fecha, setFecha] = useState(hoy);
  const [hora, setHora] = useState('10:00');
  const [motivo, setMotivo] = useState('');

  const [bookingError, setBookingError] = useState('');
  const [bookedCita, setBookedCita] = useState<Cita | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [redeemSuccess, setRedeemSuccess] = useState<CanjePremio | null>(null);
  const [redeemError, setRedeemError] = useState('');

  const bookingFormRef = useRef<HTMLElement | null>(null);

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

  const puntosActuales = gamificacion?.puntos_salud ?? 10;
  const nivelInfo = gamificacion?.nivel ?? calcularNivelSalud(puntosActuales);
  const rachaSemestral = gamificacion?.racha_semestral ?? 0;

  const findServicioMatch = (nombreObjetivo: string): Servicio | undefined => {
    const targetLower = nombreObjetivo.trim().toLowerCase();
    return (
      servicios.find((s) => s.nombre.trim().toLowerCase() === targetLower) ||
      servicios.find((s) => s.nombre.trim().toLowerCase().includes(targetLower.split(' ')[0])) ||
      servicios[0]
    );
  };

  const servicioRecomendado = sintomaSeleccionado
    ? findServicioMatch(sintomaSeleccionado.servicioNombreObjetivo)
    : null;

  const servicioActual = servicios.find((s) => s.id === servicioId) || servicios[0];

  const handleSeleccionarServicioRecomendado = () => {
    if (!sintomaSeleccionado || !servicioRecomendado) return;
    setServicioId(servicioRecomendado.id);
    if (!motivo.trim()) {
      setMotivo(sintomaSeleccionado.sintoma);
    }
    setServicioConfirmadoBanner(
      `Servicio autocompletado: ${servicioRecomendado.nombre} (S/ ${servicioRecomendado.precio_pen.toFixed(2)})`
    );
    bookingFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleAgendarLimpiezaPreventiva = () => {
    const limpieza = findServicioMatch('Profilaxis y Limpieza Ultrasónica');
    if (limpieza) {
      setServicioId(limpieza.id);
      setServicioConfirmadoBanner(
        `Servicio autocompletado: ${limpieza.nombre} (+100 pts de prevención)`
      );
    }
    setMotivo('Limpieza preventiva semestral (Racha de Salud)');
    setModoPortal('reservar');
  };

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
      setServicioConfirmadoBanner('');
    } catch (err) {
      setBookingError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCanjearPremio = async (premioId: string) => {
    setRedeemError('');
    setRedeemSuccess(null);
    setRedeemingId(premioId);
    try {
      const cupon = await onRedeemReward(premioId);
      setRedeemSuccess(cupon);
    } catch (err) {
      setRedeemError((err as Error).message);
    } finally {
      setRedeemingId(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Saludo personalizado y resumen de Racha de Salud */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-bold text-slate-900">
            Hola, {primerNombre}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {user.nombre} · DNI <span className="font-mono-tabular">{user.dni}</span>
          </p>
        </div>

        <div className="flex items-center gap-6 shrink-0">
          <div>
            <p className="text-xs text-slate-500">Racha de Salud</p>
            <p className="font-mono-tabular text-sm font-bold text-teal-700">
              Nivel {nivelInfo.nivel} · {puntosActuales} pts
            </p>
          </div>
          <div className="border-l border-slate-200 pl-6 text-right">
            <p className="text-xs text-slate-500">Mis Citas</p>
            <p className="font-mono-tabular text-lg font-bold text-slate-900">{citas.length}</p>
          </div>
        </div>
      </section>

      {/* Selector de pestañas del Portal del Paciente */}
      <div
        role="tablist"
        aria-label="Opciones del portal del paciente"
        className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={modoPortal === 'reservar'}
          onClick={() => setModoPortal('reservar')}
          className={`inline-flex items-center justify-center gap-1 sm:gap-2 py-2.5 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-sm font-medium transition-colors whitespace-nowrap ${
            modoPortal === 'reservar'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
          <span>Agendar Cita</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={modoPortal === 'citas'}
          onClick={() => setModoPortal('citas')}
          className={`inline-flex items-center justify-center gap-1 sm:gap-2 py-2.5 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-sm font-medium transition-colors whitespace-nowrap ${
            modoPortal === 'citas'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
          <span>Mis Citas ({citas.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={modoPortal === 'racha'}
          onClick={() => setModoPortal('racha')}
          className={`inline-flex items-center justify-center gap-1 sm:gap-2 py-2.5 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-sm font-medium transition-colors whitespace-nowrap ${
            modoPortal === 'racha'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
          <span>Racha de Salud</span>
        </button>
      </div>

      {modoPortal === 'reservar' && (
        <div className="space-y-5">
          {/* Cotizador Inteligente por Síntomas */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <Stethoscope className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  ¿No sabes qué servicio elegir? Cuéntanos qué sientes
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Toca una molestia u objetivo para ver el tratamiento sugerido y su rango estimado en soles.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SINTOMAS_COTIZADOR.map((item) => {
                const isSelected = sintomaSeleccionado?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSintomaSeleccionado(item)}
                    className={`text-left p-3.5 rounded-lg border transition-colors ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50/70 text-slate-900'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <p className="text-sm font-medium text-slate-900">{item.sintoma}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.especialidad} · {item.subtitulo}
                    </p>
                  </button>
                );
              })}
            </div>

            {sintomaSeleccionado && servicioRecomendado && (
              <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-slate-500">
                    Tratamiento recomendado · {servicioRecomendado.categoria} ·{' '}
                    <span className="font-mono-tabular">{servicioRecomendado.duracion_min} min</span>
                  </p>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {servicioRecomendado.nombre}
                  </h3>
                  <p className="text-xs text-slate-600">{sintomaSeleccionado.explicacion}</p>
                  <p className="text-xs text-slate-700 pt-1">
                    Rango estimado:{' '}
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {sintomaSeleccionado.rangoEstimadoPen}
                    </span>{' '}
                    · Tarifa base en clínica:{' '}
                    <span className="font-mono-tabular font-bold text-teal-700">
                      S/ {Number(servicioRecomendado.precio_pen).toFixed(2)}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSeleccionarServicioRecomendado}
                  className="px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Seleccionar y Reservar este servicio
                </button>
              </div>
            )}
          </section>

          {/* Formulario de Reserva */}
          <section ref={bookingFormRef} className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Agenda tu Próxima Cita
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Elige el tratamiento, el odontólogo y el horario de tu preferencia.
            </p>

            {servicioConfirmadoBanner && (
              <div
                role="status"
                className="mt-4 p-3 rounded-lg bg-teal-50 border border-teal-200 text-teal-900 text-xs font-medium"
              >
                {servicioConfirmadoBanner}
              </div>
            )}

            {bookedCita && (
              <div className="mt-4 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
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
                <a
                  href={buildGoogleCalendarUrl(bookedCita)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-100 text-emerald-900 text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Agregar a Google Calendar</span>
                </a>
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
                  onChange={(e) => {
                    setServicioId(Number(e.target.value));
                    setServicioConfirmadoBanner('');
                  }}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-teal-700"
                >
                  {servicios.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.categoria}] {s.nombre} — S/ {s.precio_pen.toFixed(2)} ({s.duracion_min} min)
                    </option>
                  ))}
                </select>
                {servicioActual && (
                  <p className="text-xs text-slate-500 mt-1">
                    Especialidad: {servicioActual.categoria} · Duración:{' '}
                    <span className="font-mono-tabular">{servicioActual.duracion_min} min</span> · Tarifa:{' '}
                    <span className="font-mono-tabular font-semibold text-slate-800">
                      S/ {Number(servicioActual.precio_pen).toFixed(2)}
                    </span>
                  </p>
                )}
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
        </div>
      )}

      {modoPortal === 'citas' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Mis Citas y Comprobantes
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Historial personal de citas, enlace a Google Calendar y boletas emitidas para DNI{' '}
              <span className="font-mono-tabular">{user.dni}</span>.
            </p>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500 py-6 text-center">Cargando tus citas...</p>
          ) : (
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2">Citas Registradas</h3>
                {citas.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center border border-slate-200 rounded-lg">
                    Aún no tienes citas reservadas. Usa la pestaña Agendar Cita para reservar la primera.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {citas.map((c) => {
                      const pagoAsociado = pagados.find((p) => p.cita_id === c.id);
                      const calendarUrl = buildGoogleCalendarUrl(c);
                      const whatsappUrl = pagoAsociado
                        ? buildWhatsAppReceiptUrl(
                            pagoAsociado,
                            user.telefono,
                            puntosActuales,
                            nivelInfo.nivel
                          )
                        : null;

                      return (
                        <li
                          key={c.id}
                          className="p-3.5 rounded-lg border border-slate-200 text-xs space-y-2"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <div className="font-semibold text-sm text-slate-900">
                                {c.servicio_nombre}
                              </div>
                              <div className="text-slate-500 font-mono-tabular mt-0.5">
                                {c.fecha} · {c.hora} ({c.servicio_duracion || 30} min) · {c.codigo}
                              </div>
                              <div className="text-slate-600 mt-0.5">{c.odontologo_nombre}</div>
                            </div>
                            <span className="font-mono-tabular font-semibold text-teal-700 shrink-0">
                              {c.estado}
                            </span>
                          </div>

                          {(c.estado === 'Programada' || c.estado === 'En Espera' || pagoAsociado) && (
                            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                              {(c.estado === 'Programada' || c.estado === 'En Espera') && (
                                <a
                                  href={calendarUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium whitespace-nowrap"
                                >
                                  <CalendarPlus className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                                  <span>Agregar a Google Calendar</span>
                                </a>
                              )}

                              {pagoAsociado && whatsappUrl && (
                                <>
                                  <a
                                    href={whatsappUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-medium whitespace-nowrap"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Enviar / Recibir Boleta por WhatsApp</span>
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => onViewReceipt(pagoAsociado)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium whitespace-nowrap"
                                  >
                                    <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Ver Boleta ({pagoAsociado.numero_comprobante})</span>
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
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
                        className="p-3 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-mono-tabular font-semibold text-teal-700">
                            {p.numero_comprobante} · S/ {Number(p.monto_pen).toFixed(2)}
                          </div>
                          <div className="text-slate-600">{p.concepto}</div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <a
                            href={buildWhatsAppReceiptUrl(
                              p,
                              user.telefono,
                              puntosActuales,
                              nivelInfo.nivel
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-medium whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Recibir por WhatsApp</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => onViewReceipt(p)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium whitespace-nowrap"
                          >
                            <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Ver Boleta</span>
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {modoPortal === 'racha' && (
        <div className="space-y-5">
          {/* Tarjeta principal de Racha de Salud y Recordatorio Preventivo */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">Programa Preventivo</p>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Racha de Salud · Nivel {nivelInfo.nivel}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {nivelInfo.titulo} · Racha semestral activa:{' '}
                  <span className="font-mono-tabular font-semibold text-teal-700">
                    {rachaSemestral} {rachaSemestral === 1 ? 'control seguido' : 'controles seguidos'}
                  </span>
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs text-slate-500">Puntos Disponibles</p>
                <p className="font-mono-tabular text-3xl font-bold text-teal-700">
                  {puntosActuales} <span className="text-sm font-medium">pts</span>
                </p>
              </div>
            </div>

            {/* Barra de progreso hacia el siguiente nivel */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-600">
                <span>
                  {nivelInfo.siguienteNivel
                    ? `Camino a Nivel ${nivelInfo.siguienteNivel}`
                    : 'Nivel máximo alcanzado'}
                </span>
                <span className="font-mono-tabular">
                  {nivelInfo.siguienteNivel
                    ? `Faltan ${nivelInfo.puntosFaltantesSiguiente} pts`
                    : '800+ pts'}
                </span>
              </div>
              <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-700 rounded-full transition-all"
                  style={{ width: `${nivelInfo.progresoPct}%` }}
                />
              </div>
              <p className="text-xs text-slate-500">
                Bronce (0–399 pts) · Plata (400–799 pts) · Oro (800+ pts)
              </p>
            </div>

            {/* Recordatorio preventivo de limpieza semestral */}
            <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-slate-900">Recordatorio de Próxima Limpieza (cada 6 meses)</p>
                {gamificacion?.proxima_limpieza_fecha ? (
                  <>
                    <p className="text-slate-600">
                      Última profilaxis:{' '}
                      <span className="font-mono-tabular font-medium text-slate-900">
                        {gamificacion.ultima_limpieza_fecha}
                      </span>{' '}
                      · Próxima recomendada:{' '}
                      <span className="font-mono-tabular font-semibold text-teal-700">
                        {gamificacion.proxima_limpieza_fecha}
                      </span>
                    </p>
                    <p className="text-slate-700">
                      {gamificacion.en_ventana_racha
                        ? 'Estás dentro de tu ventana semestral de 6 a 7 meses: si te realizas tu limpieza ahora sumas +100 pts y +50 pts extra de puntualidad.'
                        : (gamificacion.dias_para_proxima_limpieza ?? 0) > 0
                        ? `Faltan ${gamificacion.dias_para_proxima_limpieza} días para tu control recomendado y mantener activa tu racha.`
                        : 'Tu fecha recomendada de limpieza ya llegó. Agenda tu profilaxis para cuidar tu racha.'}
                    </p>
                  </>
                ) : (
                  <p className="text-slate-600">
                    Aún no registras tu primera profilaxis ultrasónica. Reserva una limpieza preventiva para ganar{' '}
                    <span className="font-semibold text-teal-700">+100 pts</span> y activar tu recordatorio semestral.
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleAgendarLimpiezaPreventiva}
                className="px-3.5 py-2 rounded-lg border border-teal-700 text-teal-700 hover:bg-teal-50 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Agendar Limpieza (+100 pts)
              </button>
            </div>
          </section>

          {/* Catálogo de Premios Canjeables */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 px-1">
              <Gift className="w-5 h-5 text-teal-700 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Catálogo de Premios Canjeables
                </h2>
                <p className="text-xs text-slate-500">
                  Canjea tus puntos por beneficios reales y muestra el cupón generado en recepción.
                </p>
              </div>
            </div>

            {redeemSuccess && (
              <div
                role="status"
                className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-1"
              >
                <p className="font-semibold">
                  ¡Premio canjeado! Código de cupón:{' '}
                  <span className="font-mono-tabular text-sm">{redeemSuccess.codigo_cupon}</span>
                </p>
                <p>
                  {redeemSuccess.premio_nombre} (-{redeemSuccess.puntos_costo} pts). Preséntalo en clínica al pagar.
                </p>
              </div>
            )}

            {redeemError && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs">
                {redeemError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PREMIOS_CATALOGO.map((premio) => {
                const alcanza = puntosActuales >= premio.costo_puntos;
                const isRedeeming = redeemingId === premio.id;
                return (
                  <div
                    key={premio.id}
                    className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-semibold text-sm text-slate-900">{premio.nombre}</h3>
                        <span className="font-mono-tabular text-xs font-bold text-teal-700 shrink-0">
                          {premio.costo_puntos} pts
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{premio.descripcion}</p>
                    </div>

                    <button
                      type="button"
                      disabled={!alcanza || isRedeeming}
                      onClick={() => handleCanjearPremio(premio.id)}
                      aria-label={`Canjear ${premio.nombre} por ${premio.costo_puntos} puntos`}
                      className={`w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                        alcanza
                          ? 'bg-teal-700 hover:bg-teal-800 text-white'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {isRedeeming
                        ? 'Generando cupón...'
                        : alcanza
                        ? 'Canjear Premio'
                        : `Faltan ${premio.costo_puntos - puntosActuales} pts`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Cupones activos y movimientos de puntos */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Mis Cupones ({gamificacion?.canjes.length ?? 0})
              </h3>
              {!gamificacion || gamificacion.canjes.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Aún no has canjeado premios. Acumula puntos asistiendo a tus controles.
                </p>
              ) : (
                <ul className="space-y-2">
                  {gamificacion.canjes.map((c) => (
                    <li key={c.id} className="p-2.5 rounded-lg border border-slate-200 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="font-mono-tabular font-bold text-teal-700">
                          {c.codigo_cupon}
                        </span>
                        <span className="text-slate-600">{c.estado}</span>
                      </div>
                      <p className="font-medium text-slate-900 mt-0.5">{c.premio_nombre}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Historial de Puntos
              </h3>
              {!gamificacion || gamificacion.movimientos.length === 0 ? (
                <p className="text-xs text-slate-500">Sin movimientos registrados aún.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {gamificacion.movimientos.slice(0, 8).map((m) => (
                    <li key={m.id} className="py-2 flex items-start justify-between gap-2">
                      <span className="text-slate-700">{m.descripcion}</span>
                      <span
                        className={`font-mono-tabular font-semibold shrink-0 ${
                          m.puntos >= 0 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {m.puntos >= 0 ? `+${m.puntos}` : m.puntos} pts
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
