import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validarDocumento,
  validarTelefono,
  convertirPenAUsd,
  calcularTotalOrdenCobro,
  hayCruceDeHorario,
  puedeCambiarEstado,
  ordenarColaConsultorio,
  calcularResumenCaja,
  generarCodigoCita,
  generarNumeroComprobante,
} from './clinicRules';

test('validarDocumento acepta DNI de 8 dígitos y rechaza formatos inválidos', () => {
  assert.equal(validarDocumento('72485190').valido, true);
  assert.equal(validarDocumento('1234').valido, false);
  assert.equal(validarDocumento('7248519A').valido, false);
});

test('validarTelefono valida números telefónicos correctamente', () => {
  assert.equal(validarTelefono('964 123 456').valido, true);
  assert.equal(validarTelefono('123').valido, false);
});

test('convertirPenAUsd calcula el equivalente en dólares con 2 decimales', () => {
  assert.equal(convertirPenAUsd(100, 0.27), 27);
  assert.equal(convertirPenAUsd(145.5, 0.268), 38.99);
  assert.throws(() => convertirPenAUsd(-10, 0.27));
  assert.throws(() => convertirPenAUsd(100, 0));
});

test('calcularTotalOrdenCobro suma tarifa base más adicional sin errores', () => {
  const orden = calcularTotalOrdenCobro(140, 25.5);
  assert.equal(orden.base, 140);
  assert.equal(orden.adicional, 25.5);
  assert.equal(orden.total, 165.5);
  assert.throws(() => calcularTotalOrdenCobro(100, -5));
});

test('hayCruceDeHorario detecta citas superpuestas excepto si están canceladas', () => {
  const citas = [
    { id: 1, odontologo_id: 1, fecha: '2026-11-27', hora: '09:00', estado: 'Programada' as const },
    { id: 2, odontologo_id: 1, fecha: '2026-11-27', hora: '10:00', estado: 'Cancelada' as const },
  ];
  assert.equal(hayCruceDeHorario(citas, 1, '2026-11-27', '09:00'), true);
  assert.equal(hayCruceDeHorario(citas, 1, '2026-11-27', '10:00'), false);
  assert.equal(hayCruceDeHorario(citas, 2, '2026-11-27', '09:00'), false);
});

test('puedeCambiarEstado respeta el flujo cerrado del consultorio', () => {
  assert.equal(puedeCambiarEstado('Programada', 'En Espera'), true);
  assert.equal(puedeCambiarEstado('En Espera', 'En Atencion'), true);
  assert.equal(puedeCambiarEstado('En Atencion', 'Atendida'), true);
  assert.equal(puedeCambiarEstado('Atendida', 'Programada'), false);
});

test('ordenarColaConsultorio prioriza En Atencion y luego En Espera por llegada', () => {
  const lista = [
    { id: 1, estado: 'Programada' as const, fecha: '2026-11-30', hora: '09:00', hora_llegada: null },
    { id: 2, estado: 'En Espera' as const, fecha: '2026-11-30', hora: '10:00', hora_llegada: '2026-11-30T09:50:00Z' },
    { id: 3, estado: 'En Atencion' as const, fecha: '2026-11-30', hora: '09:30', hora_llegada: '2026-11-30T09:20:00Z' },
    { id: 4, estado: 'Atendida' as const, fecha: '2026-11-30', hora: '08:30', hora_llegada: null },
  ];
  const ordenada = ordenarColaConsultorio(lista);
  assert.deepEqual(
    ordenada.map((c) => c.id),
    [3, 2, 1]
  );
});

test('calcularResumenCaja suma pagos cobrados y pendientes por separado', () => {
  const resumen = calcularResumenCaja([
    { monto_pen: 110, estado: 'Pagado' },
    { monto_pen: 50, estado: 'Pagado' },
    { monto_pen: 140, estado: 'Pendiente' },
  ]);
  assert.equal(resumen.totalCobradoPen, 160);
  assert.equal(resumen.totalPendientePen, 140);
  assert.equal(resumen.cantidadPagados, 2);
  assert.equal(resumen.cantidadPendientes, 1);
});

test('generadores de código de cita y comprobante producen formato esperado', () => {
  assert.equal(generarCodigoCita(7, '2026-11-27'), 'CITA-2026-0007');
  assert.equal(generarNumeroComprobante(12), 'B001-00012');
});
