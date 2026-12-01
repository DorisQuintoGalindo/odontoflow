import { useState, type FormEvent } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type { HolidayInfo, Servicio, Usuario } from '../types/clinic';

interface NewAppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  odontologos: Usuario[];
  servicios: Servicio[];
  feriados: HolidayInfo[];
  onSubmit: (payload: {
    dni: string;
    nombres: string;
    telefono: string;
    correo: string;
    alergias: string;
    odontologo_id: number;
    servicio_id: number;
    fecha: string;
    hora: string;
    motivo: string;
  }) => Promise<void>;
}

const HORARIOS_DISPONIBLES = [
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
];

export function NewAppointmentModal({
  isOpen,
  onClose,
  odontologos,
  servicios,
  feriados,
  onSubmit,
}: NewAppointmentModalProps) {
  const hoy = new Date().toISOString().slice(0, 10);
  const [dni, setDni] = useState('');
  const [nombres, setNombres] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [alergias, setAlergias] = useState('');
  const [odontologoId, setOdontologoId] = useState<number>(odontologos[0]?.id || 1);
  const [servicioId, setServicioId] = useState<number>(servicios[0]?.id || 1);
  const [fecha, setFecha] = useState(hoy);
  const [hora, setHora] = useState('09:30');
  const [motivo, setMotivo] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const feriadoMatch = feriados.find((f) => f.date === fecha);

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);
    try {
      await onSubmit({
        dni,
        nombres,
        telefono,
        correo,
        alergias,
        odontologo_id: odontologoId || odontologos[0]?.id || 1,
        servicio_id: servicioId || servicios[0]?.id || 1,
        fecha,
        hora,
        motivo,
      });
      setDni('');
      setNombres('');
      setTelefono('');
      setCorreo('');
      setAlergias('');
      setMotivo('');
      onClose();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-cita-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 my-8">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <h2 id="new-cita-title" className="font-display text-lg font-semibold text-slate-900">
            Registrar Nueva Cita
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de nueva cita"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="modal-dni" className="block text-xs font-medium text-slate-700 mb-1">
                DNI del Paciente *
              </label>
              <input
                id="modal-dni"
                type="text"
                required
                maxLength={12}
                value={dni}
                onChange={(e) => setDni(e.target.value)}
                placeholder="Ej. 74521890"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label htmlFor="modal-telefono" className="block text-xs font-medium text-slate-700 mb-1">
                Teléfono / WhatsApp *
              </label>
              <input
                id="modal-telefono"
                type="tel"
                required
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Ej. 964552100"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="modal-nombres" className="block text-xs font-medium text-slate-700 mb-1">
                Nombres y Apellidos *
              </label>
              <input
                id="modal-nombres"
                type="text"
                required
                value={nombres}
                onChange={(e) => setNombres(e.target.value)}
                placeholder="Ej. Lucero Ramos Pérez"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label htmlFor="modal-correo" className="block text-xs font-medium text-slate-700 mb-1">
                Correo Electrónico (Opcional)
              </label>
              <input
                id="modal-correo"
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="paciente@correo.pe"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="modal-odontologo" className="block text-xs font-medium text-slate-700 mb-1">
                Odontólogo *
              </label>
              <select
                id="modal-odontologo"
                value={odontologoId}
                onChange={(e) => setOdontologoId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-teal-700"
              >
                {odontologos.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="modal-servicio" className="block text-xs font-medium text-slate-700 mb-1">
                Servicio Odontológico *
              </label>
              <select
                id="modal-servicio"
                value={servicioId}
                onChange={(e) => setServicioId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-teal-700"
              >
                {servicios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre} — S/ {s.precio_pen.toFixed(2)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="modal-fecha" className="block text-xs font-medium text-slate-700 mb-1">
                Fecha de la Cita *
              </label>
              <input
                id="modal-fecha"
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label htmlFor="modal-hora" className="block text-xs font-medium text-slate-700 mb-1">
                Horario *
              </label>
              <select
                id="modal-hora"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular bg-white focus:outline-none focus:border-teal-700"
              >
                {HORARIOS_DISPONIBLES.map((h) => (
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
                Aviso de calendario (API Feriados Perú): el {fecha} es feriado nacional (
                <strong>{feriadoMatch.localName}</strong>). Verifica si el consultorio atenderá ese día.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="modal-alergias" className="block text-xs font-medium text-slate-700 mb-1">
                Alergias conocidas
              </label>
              <input
                id="modal-alergias"
                type="text"
                value={alergias}
                onChange={(e) => setAlergias(e.target.value)}
                placeholder="Ninguna reportada"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label htmlFor="modal-motivo" className="block text-xs font-medium text-slate-700 mb-1">
                Motivo de consulta
              </label>
              <input
                id="modal-motivo"
                type="text"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Dolor, limpieza o control"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-medium"
            >
              {saving ? 'Guardando...' : 'Guardar Cita'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
