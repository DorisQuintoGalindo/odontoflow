import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, FileText, Play } from 'lucide-react';
import type { Cita, HistoriaClinica, ToothCondition, ToothFinding } from '../types/clinic';
import { calcularTotalOrdenCobro, ordenarColaConsultorio } from '../utils/clinicRules';

interface ConsultorioViewProps {
  citas: Cita[];
  selectedCitaId: number | null;
  authFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  onSelectCita: (cita: Cita) => void;
  onStartAttention: (citaId: number) => Promise<void>;
  onFinishAttention: (payload: {
    cita_id: number;
    diagnostico: string;
    tratamiento_realizado: string;
    receta: string;
    piezas: ToothFinding[];
    observaciones: string;
    monto_extra_pen: number;
    nota_cobro: string;
  }) => Promise<void>;
}

const UPPER_RIGHT = [18, 17, 16, 15, 14, 13, 12, 11];
const UPPER_LEFT = [21, 22, 23, 24, 25, 26, 27, 28];
const LOWER_RIGHT = [48, 47, 46, 45, 44, 43, 42, 41];
const LOWER_LEFT = [31, 32, 33, 34, 35, 36, 37, 38];

const CONDICIONES: Array<{
  id: ToothCondition;
  label: string;
  code: string;
  style: string;
}> = [
  { id: 'Sano', label: 'Sano', code: '', style: 'bg-white border-slate-300 text-slate-700' },
  { id: 'Caries', label: 'Caries', code: 'C', style: 'bg-red-50 border-red-400 text-red-800' },
  { id: 'Resina', label: 'Resina', code: 'R', style: 'bg-sky-50 border-sky-400 text-sky-800' },
  { id: 'Endodoncia', label: 'Endodoncia', code: 'E', style: 'bg-amber-50 border-amber-400 text-amber-800' },
  { id: 'Corona', label: 'Corona', code: 'K', style: 'bg-teal-50 border-teal-500 text-teal-800' },
  { id: 'Extraccion', label: 'Extracción', code: 'X', style: 'bg-slate-200 border-slate-500 text-slate-900' },
];

export function ConsultorioView({
  citas,
  selectedCitaId,
  authFetch,
  onSelectCita,
  onStartAttention,
  onFinishAttention,
}: ConsultorioViewProps) {
  const colaAtencion = useMemo(() => ordenarColaConsultorio(citas), [citas]);
  const enSalaCount = colaAtencion.filter(
    (c) => c.estado === 'En Espera' || c.estado === 'En Atencion'
  ).length;

  const activeCita =
    colaAtencion.find((c) => c.id === selectedCitaId) || colaAtencion[0] || null;

  const [historias, setHistorias] = useState<HistoriaClinica[]>([]);
  const [loadingHist, setLoadingHist] = useState(false);
  const [herramienta, setHerramienta] = useState<ToothCondition>('Caries');
  const [piezasMap, setPiezasMap] = useState<Record<number, ToothCondition>>({});

  const [diagnostico, setDiagnostico] = useState('');
  const [tratamiento, setTratamiento] = useState('');
  const [receta, setReceta] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [montoExtra, setMontoExtra] = useState('0');
  const [notaCobro, setNotaCobro] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!activeCita) {
      setHistorias([]);
      return;
    }
    let cancelled = false;
    setLoadingHist(true);
    authFetch(`/api/historias/${activeCita.paciente_id}`)
      .then((res) => res.json())
      .then((data: HistoriaClinica[]) => {
        if (!cancelled && Array.isArray(data)) {
          setHistorias(data);
        }
      })
      .catch(() => {
        if (!cancelled) setHistorias([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingHist(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCita?.id, activeCita?.paciente_id, authFetch]);

  const toggleTooth = (pieza: number) => {
    setPiezasMap((prev) => {
      const next = { ...prev };
      if (herramienta === 'Sano' || next[pieza] === herramienta) {
        delete next[pieza];
      } else {
        next[pieza] = herramienta;
      }
      return next;
    });
  };

  const ordenPreview = activeCita
    ? calcularTotalOrdenCobro(
        Number(activeCita.servicio_precio || 0),
        Math.max(0, Number(montoExtra || 0) || 0)
      )
    : { base: 0, adicional: 0, total: 0 };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeCita) return;
    setFormError('');
    setSubmitting(true);
    try {
      const piezas: ToothFinding[] = Object.entries(piezasMap).map(([num, condicion]) => ({
        pieza: Number(num),
        condicion,
      }));
      await onFinishAttention({
        cita_id: activeCita.id,
        diagnostico,
        tratamiento_realizado: tratamiento,
        receta,
        piezas,
        observaciones,
        monto_extra_pen: Math.max(0, Number(montoExtra || 0) || 0),
        nota_cobro: notaCobro,
      });
      setDiagnostico('');
      setTratamiento('');
      setReceta('');
      setObservaciones('');
      setMontoExtra('0');
      setNotaCobro('');
      setPiezasMap({});
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const renderToothRow = (numbers: number[]) => (
    <div className="flex items-center gap-1">
      {numbers.map((num) => {
        const cond = piezasMap[num] || 'Sano';
        const cfg = CONDICIONES.find((c) => c.id === cond) || CONDICIONES[0];
        return (
          <button
            key={num}
            type="button"
            onClick={() => toggleTooth(num)}
            aria-label={`Pieza dental ${num}, estado ${cond}`}
            className={`w-9 h-12 rounded-md border flex flex-col items-center justify-center text-xs transition-colors ${cfg.style}`}
          >
            <span className="font-mono-tabular font-semibold text-[11px]">{num}</span>
            <span className="font-mono-tabular text-[10px] font-bold h-3.5">
              {cfg.code || '·'}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Sala de espera del odontólogo */}
      <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Sala de Espera ({enSalaCount})
          </h2>
          <span className="text-xs text-slate-500 font-mono-tabular">
            Total pendientes: {colaAtencion.length}
          </span>
        </div>
        <p className="text-xs text-slate-500 mt-0.5">
          Pacientes ordenados por llegada a sala de espera. Haz clic para abrir su ficha.
        </p>

        <div className="mt-4 space-y-2">
          {colaAtencion.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No hay pacientes esperando atención en este consultorio.
            </p>
          ) : (
            colaAtencion.map((c) => {
              const selected = activeCita?.id === c.id;
              const isWaiting = c.estado === 'En Espera' || c.estado === 'En Atencion';
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCita(c)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    selected
                      ? 'border-teal-700 bg-teal-50/60'
                      : isWaiting
                      ? 'border-amber-300 bg-amber-50/40 hover:bg-amber-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm text-slate-900 truncate">
                      {c.paciente_nombre}
                    </span>
                    <span className="font-mono-tabular text-xs font-semibold text-slate-700 shrink-0">
                      {c.hora}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    {c.servicio_nombre}
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                    <span>{c.estado}</span>
                    {c.hora_llegada && (
                      <span className="font-mono-tabular">
                        Llegó {new Date(c.hora_llegada).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Ficha clínica + Odontograma + Orden a Caja */}
      <div className="xl:col-span-8 space-y-6">
        {!activeCita ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
            No hay pacientes pendientes en tu cola de atención.
          </div>
        ) : (
          <>
            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    {activeCita.paciente_nombre}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    DNI <span className="font-mono-tabular">{activeCita.paciente_dni}</span> · Cita{' '}
                    <span className="font-mono-tabular">{activeCita.codigo}</span> ·{' '}
                    {activeCita.servicio_nombre}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {activeCita.estado === 'En Espera' && (
                    <button
                      type="button"
                      onClick={() => onStartAttention(activeCita.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-700 text-teal-800 hover:bg-teal-50 text-xs font-medium"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Iniciar Atención</span>
                    </button>
                  )}
                  <div className="text-right">
                    <span className="text-xs text-slate-500">Tarifa base</span>
                    <p className="font-mono-tabular text-base font-bold text-slate-900">
                      S/ {Number(activeCita.servicio_precio || 0).toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>

              {activeCita.paciente_alergias &&
                activeCita.paciente_alergias.toLowerCase() !== 'ninguna reportada' && (
                  <div className="mt-4 flex items-center gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <span>
                      Alergia registrada: <strong>{activeCita.paciente_alergias}</strong>
                    </span>
                  </div>
                )}

              {/* Odontograma FDI */}
              <div className="mt-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      Odontograma FDI (Marcar Piezas Tratadas)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Selecciona el estado y haz clic en cada pieza dental intervenida.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CONDICIONES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setHerramienta(c.id)}
                        className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
                          herramienta === c.id
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {c.code ? `${c.code} · ${c.label}` : c.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 overflow-x-auto space-y-3">
                  <div className="flex items-center justify-center gap-4 min-w-max">
                    {renderToothRow(UPPER_RIGHT)}
                    <div className="w-px h-10 bg-slate-300" aria-hidden="true" />
                    {renderToothRow(UPPER_LEFT)}
                  </div>
                  <div className="border-t border-slate-200" />
                  <div className="flex items-center justify-center gap-4 min-w-max">
                    {renderToothRow(LOWER_RIGHT)}
                    <div className="w-px h-10 bg-slate-300" aria-hidden="true" />
                    {renderToothRow(LOWER_LEFT)}
                  </div>
                </div>
              </div>

              {/* Evolución y orden directa a Caja */}
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {formError && (
                  <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="diagnostico" className="block text-xs font-medium text-slate-700 mb-1">
                      Diagnóstico Clínico *
                    </label>
                    <textarea
                      id="diagnostico"
                      required
                      rows={3}
                      value={diagnostico}
                      onChange={(e) => setDiagnostico(e.target.value)}
                      placeholder="Ej. Caries dentinaria profunda en pieza 16 sin compromiso pulpar."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <label htmlFor="tratamiento" className="block text-xs font-medium text-slate-700 mb-1">
                      Tratamiento Realizado *
                    </label>
                    <textarea
                      id="tratamiento"
                      required
                      rows={3}
                      value={tratamiento}
                      onChange={(e) => setTratamiento(e.target.value)}
                      placeholder="Ej. Aislamiento absoluto y restauración con resina estética A2."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="receta" className="block text-xs font-medium text-slate-700 mb-1">
                      Receta / Indicaciones
                    </label>
                    <input
                      id="receta"
                      type="text"
                      value={receta}
                      onChange={(e) => setReceta(e.target.value)}
                      placeholder="Ej. Ibuprofeno 400mg cada 8h por 3 días."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <label htmlFor="observaciones" className="block text-xs font-medium text-slate-700 mb-1">
                      Observaciones / Próximo Control
                    </label>
                    <input
                      id="observaciones"
                      type="text"
                      value={observaciones}
                      onChange={(e) => setObservaciones(e.target.value)}
                      placeholder="Ej. Control en 15 días."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                  <div>
                    <label htmlFor="monto-extra" className="block text-xs font-medium text-slate-700 mb-1">
                      Adicional para Caja (S/)
                    </label>
                    <input
                      id="monto-extra"
                      type="number"
                      min="0"
                      step="0.50"
                      value={montoExtra}
                      onChange={(e) => setMontoExtra(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono-tabular focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <label htmlFor="nota-cobro" className="block text-xs font-medium text-slate-700 mb-1">
                      Nota para Recepción / Caja
                    </label>
                    <input
                      id="nota-cobro"
                      type="text"
                      value={notaCobro}
                      onChange={(e) => setNotaCobro(e.target.value)}
                      placeholder="Ej. Anestesia o radiografía extra"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Orden total a enviar a Caja</p>
                    <p className="font-mono-tabular text-lg font-bold text-slate-900">
                      S/ {ordenPreview.total.toFixed(2)}
                    </p>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-medium transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {submitting
                        ? 'Enviando Orden...'
                        : 'Finalizar y Enviar Orden a Caja'}
                    </span>
                  </button>
                </div>
              </form>
            </section>

            {/* Historial previo del paciente */}
            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <FileText className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Historial Clínico Previo del Paciente
                </h3>
              </div>

              {loadingHist ? (
                <p className="text-sm text-slate-500 py-4">Cargando antecedentes...</p>
              ) : historias.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">
                  Primera atención registrada en el sistema para este paciente.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 mt-2">
                  {historias.map((h) => (
                    <article key={h.id} className="py-3 text-sm space-y-1">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>{h.odontologo_nombre}</span>
                        <span className="font-mono-tabular">{h.fecha}</span>
                      </div>
                      <p className="font-medium text-slate-900">Diagnóstico: {h.diagnostico}</p>
                      <p className="text-slate-700">Tratamiento: {h.tratamiento_realizado}</p>
                      {h.piezas && h.piezas.length > 0 && (
                        <p className="text-xs text-slate-600 font-mono-tabular">
                          Piezas:{' '}
                          {h.piezas.map((p) => `#${p.pieza} (${p.condicion})`).join(' · ')}
                        </p>
                      )}
                      {h.receta && <p className="text-xs text-slate-500">Receta: {h.receta}</p>}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
