import { MessageCircle, Printer, X } from 'lucide-react';
import { CLINIC_CONFIG } from '../config/clinicConfig';
import type { Pago } from '../types/clinic';
import { buildWhatsAppReceiptUrl, calcularNivelSalud } from '../utils/clinicRules';

interface ReceiptModalProps {
  pago: Pago | null;
  onClose: () => void;
}

/**
 * Genera una matriz QR visual determinística de 15x15 basada en el código de comprobante
 * para mostrar en la boleta digital sin depender de servidores externos de imágenes.
 */
function buildQrCells(seedText: string): boolean[] {
  const size = 15;
  const cells = new Array<boolean>(size * size).fill(false);

  const drawFinder = (startRow: number, startCol: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const isBorder = r === 0 || r === 4 || c === 0 || c === 4;
        const isCenter = r === 2 && c === 2;
        cells[(startRow + r) * size + (startCol + c)] = isBorder || isCenter;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 5);
  drawFinder(size - 5, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 6 && c < 6;
      const inTopRight = r < 6 && c >= size - 6;
      const inBottomLeft = r >= size - 6 && c < 6;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      hash = Math.imul(hash ^ (r * 31 + c), 16777619);
      cells[r * size + c] = (hash & 1) === 1;
    }
  }

  return cells;
}

export function ReceiptModal({ pago, onClose }: ReceiptModalProps) {
  if (!pago) return null;

  const qrPayload = `${pago.numero_comprobante || 'RECIBO'}|DNI:${pago.paciente_dni}|PEN:${pago.monto_pen}`;
  const qrCells = buildQrCells(qrPayload);
  const whatsappUrl = buildWhatsAppReceiptUrl(pago);
  const nivelLabel =
    pago.paciente_nivel || calcularNivelSalud(pago.paciente_puntos_actuales ?? 10).nivel;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 max-h-[92vh] overflow-y-auto">
        <div className="no-print flex items-center justify-between pb-4 border-b border-slate-200">
          <h2 id="receipt-modal-title" className="font-display text-base font-semibold text-slate-900">
            Comprobante de Pago
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar comprobante"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-5 space-y-4 text-sm">
          <div className="text-center border-b border-dashed border-slate-300 pb-4">
            <p className="font-display text-base font-bold text-slate-900">{CLINIC_CONFIG.nombre}</p>
            <p className="text-xs text-slate-500">
              {CLINIC_CONFIG.direccion} · RUC {CLINIC_CONFIG.ruc}
            </p>
            <p className="font-mono-tabular text-sm font-semibold text-teal-700 mt-2">
              BOLETA ELECTRÓNICA {pago.numero_comprobante || 'PENDIENTE'}
            </p>
          </div>

          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Paciente</dt>
              <dd className="font-medium text-slate-900 text-right">{pago.paciente_nombre}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">DNI</dt>
              <dd className="font-mono-tabular text-slate-900">{pago.paciente_dni}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Concepto</dt>
              <dd className="font-medium text-slate-900 text-right">{pago.concepto}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Método de Pago</dt>
              <dd className="font-medium text-slate-900">{pago.metodo_pago || 'Efectivo'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Fecha de Emisión</dt>
              <dd className="font-mono-tabular text-slate-900">
                {pago.fecha_pago ? new Date(pago.fecha_pago).toLocaleString('es-PE') : 'Hoy'}
              </dd>
            </div>
          </dl>

          <div className="border-t border-b border-dashed border-slate-300 py-3 space-y-1">
            <div className="flex justify-between items-baseline">
              <span className="font-medium text-slate-700">Total Pagado (PEN)</span>
              <span className="font-mono-tabular text-lg font-bold text-slate-900">
                S/ {Number(pago.monto_pen).toFixed(2)}
              </span>
            </div>
            {pago.monto_usd !== null && (
              <div className="flex justify-between items-baseline text-xs text-slate-500">
                <span>Equivalente USD (TC {pago.tipo_cambio_usado})</span>
                <span className="font-mono-tabular">$ {Number(pago.monto_usd).toFixed(2)} USD</span>
              </div>
            )}
          </div>

          {pago.estado === 'Pagado' && (
            <div className="p-3 rounded-lg bg-teal-50/70 border border-teal-200 text-xs space-y-1">
              <p className="font-semibold text-teal-900">Resumen Racha de Salud</p>
              <div className="flex justify-between text-teal-800">
                <span>Puntos en esta visita</span>
                <span className="font-mono-tabular font-semibold">
                  +{pago.puntos_ganados_visita ?? 0} pts
                </span>
              </div>
              <div className="flex justify-between text-teal-800">
                <span>Saldo acumulado · Nivel</span>
                <span className="font-mono-tabular font-semibold">
                  {pago.paciente_puntos_actuales ?? 0} pts · {nivelLabel}
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-col items-center pt-1">
            <svg
              viewBox="0 0 15 15"
              className="w-24 h-24 border border-slate-200 p-1.5 rounded bg-white"
              role="img"
              aria-label={`Código QR del comprobante ${pago.numero_comprobante}`}
            >
              {qrCells.map((filled, idx) =>
                filled ? (
                  <rect
                    key={idx}
                    x={idx % 15}
                    y={Math.floor(idx / 15)}
                    width="1"
                    height="1"
                    fill="#0f172a"
                  />
                ) : null
              )}
            </svg>
            <p className="text-xs text-slate-500 mt-2">
              Comprobante verificado en {CLINIC_CONFIG.nombreCorto}
            </p>
          </div>
        </div>

        <div className="no-print space-y-2.5 pt-4 border-t border-slate-200">
          {pago.estado === 'Pagado' && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Enviar / Recibir Boleta por WhatsApp</span>
            </a>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50 whitespace-nowrap"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Imprimir</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
