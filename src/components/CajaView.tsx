import { useMemo, useState } from 'react';
import { MessageCircle, Receipt, RefreshCw } from 'lucide-react';
import type { ExchangeRateInfo, Pago, PaymentMethod } from '../types/clinic';
import {
  buildWhatsAppReceiptUrl,
  calcularResumenCaja,
  convertirPenAUsd,
} from '../utils/clinicRules';

interface CajaViewProps {
  pagos: Pago[];
  exchangeRate: ExchangeRateInfo | null;
  onRefreshRate: () => Promise<void>;
  onCollectPayment: (pagoId: number, metodo: PaymentMethod) => Promise<Pago>;
  onViewReceipt: (pago: Pago) => void;
}

const METODOS_PAGO: PaymentMethod[] = ['Yape / Plin', 'Efectivo', 'Tarjeta', 'Transferencia'];

export function CajaView({
  pagos,
  exchangeRate,
  onRefreshRate,
  onCollectPayment,
  onViewReceipt,
}: CajaViewProps) {
  const [metodosSeleccionados, setMetodosSeleccionados] = useState<Record<number, PaymentMethod>>({});
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [refreshingRate, setRefreshingRate] = useState(false);

  const resumen = useMemo(() => calcularResumenCaja(pagos), [pagos]);
  const pendientes = pagos.filter((p) => p.estado === 'Pendiente');
  const pagados = pagos.filter((p) => p.estado === 'Pagado');

  const tasaActual = exchangeRate?.rate || 0.268;

  const handleCobrar = async (pagoId: number) => {
    const metodo = metodosSeleccionados[pagoId] || 'Yape / Plin';
    setProcessingId(pagoId);
    try {
      const pagado = await onCollectPayment(pagoId, metodo);
      onViewReceipt(pagado);
    } finally {
      setProcessingId(null);
    }
  };

  const handleActualizarTasa = async () => {
    setRefreshingRate(true);
    try {
      await onRefreshRate();
    } finally {
      setRefreshingRate(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Resumen de Caja + Tipo de Cambio en vivo */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Ingresos Cobrados (PEN)</p>
          <p className="font-mono-tabular text-2xl font-bold text-emerald-700 mt-1">
            S/ {resumen.totalCobradoPen.toFixed(2)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {resumen.cantidadPagados} comprobantes emitidos
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Órdenes por Cobrar</p>
          <p
            className={`font-mono-tabular text-2xl font-bold mt-1 ${
              resumen.totalPendientePen > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            S/ {resumen.totalPendientePen.toFixed(2)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {resumen.cantidadPendientes} órdenes enviadas por consultorio
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Tipo de Cambio PEN a USD</p>
              <p className="font-mono-tabular text-xl font-bold text-slate-900 mt-1">
                1 PEN = {tasaActual.toFixed(4)} USD
              </p>
            </div>
            <button
              type="button"
              onClick={handleActualizarTasa}
              disabled={refreshingRate}
              aria-label="Actualizar tipo de cambio"
              className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshingRate ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
          <p className="text-xs text-slate-500 mt-2 truncate">
            {exchangeRate ? exchangeRate.provider : 'Consultando ExchangeRate-API...'}
            {exchangeRate?.fallback ? ' (Respaldo)' : ''}
          </p>
        </div>
      </section>

      {/* Órdenes de cobro enviadas por el Odontólogo con desglose exacto */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Órdenes de Cobro Pendientes ({pendientes.length})
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Montos calculados desde consultorio con tarifa base más adicionales; al cobrar se abonan los puntos de Racha de Salud.
        </p>

        {pendientes.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            No hay órdenes pendientes de cobro en este momento.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto border-t border-slate-200">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-3">Paciente</th>
                  <th className="py-3 px-3">Detalle de Atención</th>
                  <th className="py-3 px-3 text-right">Desglose (PEN)</th>
                  <th className="py-3 px-3 text-right">Total a Cobrar</th>
                  <th className="py-3 px-3">Método</th>
                  <th className="py-3 px-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pendientes.map((pago) => {
                  const montoUsd = convertirPenAUsd(pago.monto_pen, tasaActual);
                  const metodoActual = metodosSeleccionados[pago.id] || 'Yape / Plin';
                  return (
                    <tr key={pago.id}>
                      <td className="py-3 px-3 align-top">
                        <div className="font-medium text-slate-900">{pago.paciente_nombre}</div>
                        <div className="font-mono-tabular text-xs text-slate-500">
                          DNI {pago.paciente_dni}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="text-slate-900 font-medium">{pago.concepto}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {pago.odontologo_nombre || 'Odontólogo'}
                          {pago.nota_cobro ? ` · ${pago.nota_cobro}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap text-xs text-slate-600 font-mono-tabular">
                        <div>Base: S/ {Number(pago.monto_base_pen).toFixed(2)}</div>
                        <div>Adic: S/ {Number(pago.monto_adicional_pen).toFixed(2)}</div>
                      </td>
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                        <div className="font-mono-tabular font-bold text-slate-900">
                          S/ {Number(pago.monto_pen).toFixed(2)}
                        </div>
                        <div className="font-mono-tabular text-xs text-slate-500">
                          $ {montoUsd.toFixed(2)} USD
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <label htmlFor={`metodo-${pago.id}`} className="sr-only">
                          Método de pago para {pago.paciente_nombre}
                        </label>
                        <select
                          id={`metodo-${pago.id}`}
                          value={metodoActual}
                          onChange={(e) =>
                            setMetodosSeleccionados((prev) => ({
                              ...prev,
                              [pago.id]: e.target.value as PaymentMethod,
                            }))
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                        >
                          {METODOS_PAGO.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={processingId === pago.id}
                          onClick={() => handleCobrar(pago.id)}
                          aria-label={`Cobrar ${pago.concepto} a ${pago.paciente_nombre}`}
                          className="px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-medium"
                        >
                          {processingId === pago.id ? 'Procesando...' : 'Cobrar y Emitir'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Historial de comprobantes emitidos */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Comprobantes Emitidos ({pagados.length})
        </h2>

        {pagados.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            Aún no se han emitido comprobantes.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto border-t border-slate-200">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-3">Comprobante</th>
                  <th className="py-3 px-3">Paciente</th>
                  <th className="py-3 px-3">Concepto</th>
                  <th className="py-3 px-3">Método</th>
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 px-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pagados.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-3 font-mono-tabular font-semibold text-teal-700 whitespace-nowrap">
                      {p.numero_comprobante}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-900">{p.paciente_nombre}</div>
                      <div className="font-mono-tabular text-xs text-slate-500">
                        DNI {p.paciente_dni} · +{p.puntos_ganados_visita ?? 0} pts
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-700">{p.concepto}</td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">{p.metodo_pago}</td>
                    <td className="py-3 px-3 text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                      S/ {Number(p.monto_pen).toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={buildWhatsAppReceiptUrl(p)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Enviar boleta ${p.numero_comprobante} por WhatsApp`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium whitespace-nowrap shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>WhatsApp</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => onViewReceipt(p)}
                          aria-label={`Ver comprobante ${p.numero_comprobante}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium whitespace-nowrap shrink-0"
                        >
                          <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ver Boleta</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
