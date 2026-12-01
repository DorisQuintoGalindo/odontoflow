import { useCallback, useEffect, useMemo, useState } from 'react';
import { Sidebar, type ActiveTab } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ReceptionView } from './components/ReceptionView';
import { ConsultorioView } from './components/ConsultorioView';
import { CajaView } from './components/CajaView';
import { PortalPacienteView } from './components/PortalPacienteView';
import { PacientesView } from './components/PacientesView';
import { NewAppointmentModal } from './components/NewAppointmentModal';
import { ReceiptModal } from './components/ReceiptModal';
import type {
  AppointmentStatus,
  Cita,
  ExchangeRateInfo,
  HolidayInfo,
  Paciente,
  Pago,
  PaymentMethod,
  Servicio,
  ToothFinding,
  Usuario,
  WorkspaceRole,
} from './types/clinic';

function getInitialRole(): WorkspaceRole {
  const params = new URLSearchParams(window.location.search);
  const urlRol = params.get('rol');
  if (urlRol === 'recepcionista' || urlRol === 'odontologo' || urlRol === 'paciente') {
    return urlRol;
  }
  return 'recepcionista';
}

export default function App() {
  const [activeRole, setActiveRole] = useState<WorkspaceRole>(getInitialRole);
  const [activeTab, setActiveTab] = useState<ActiveTab>(
    getInitialRole() === 'odontologo' ? 'consultorio' : 'recepcion'
  );
  const [selectedOdontologoId, setSelectedOdontologoId] = useState<number | 'all'>('all');

  const [citas, setCitas] = useState<Cita[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [odontologos, setOdontologos] = useState<Usuario[]>([]);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [exchangeRate, setExchangeRate] = useState<ExchangeRateInfo | null>(null);
  const [feriados, setFeriados] = useState<HolidayInfo[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const [newCitaModalOpen, setNewCitaModalOpen] = useState(false);
  const [selectedCitaId, setSelectedCitaId] = useState<number | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<Pago | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 4000);
  };

  const handleChangeRole = (role: WorkspaceRole) => {
    setActiveRole(role);
    setErrorBanner('');
    if (role === 'recepcionista') {
      setActiveTab('recepcion');
    } else if (role === 'odontologo') {
      setActiveTab('consultorio');
    }
  };

  const loadAllData = useCallback(async () => {
    setErrorBanner('');
    try {
      const [catRes, citasRes, pacRes, pagosRes] = await Promise.all([
        fetch('/api/catalogos'),
        fetch('/api/citas'),
        fetch('/api/pacientes'),
        fetch('/api/pagos'),
      ]);

      if (!catRes.ok || !citasRes.ok || !pacRes.ok || !pagosRes.ok) {
        throw new Error('Error al cargar los datos clínicos desde el servidor.');
      }

      const [catData, citasData, pacData, pagosData] = await Promise.all([
        catRes.json(),
        citasRes.json(),
        pacRes.json(),
        pagosRes.json(),
      ]);

      setOdontologos(catData.odontologos || []);
      setServicios(catData.servicios || []);
      setCitas(citasData || []);
      setPacientes(pacData || []);
      setPagos(pagosData || []);
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadExternalData = useCallback(async () => {
    try {
      const [rateRes, holRes] = await Promise.all([
        fetch('/api/externa/tipo-cambio'),
        fetch('/api/externa/feriados?anio=2026'),
      ]);
      if (rateRes.ok) {
        setExchangeRate(await rateRes.json());
      }
      if (holRes.ok) {
        const holData = await holRes.json();
        setFeriados(holData.holidays || []);
      }
    } catch {
      // Los respaldos ya están cubiertos en el servidor
    }
  }, []);

  useEffect(() => {
    void loadAllData();
    void loadExternalData();
  }, [loadAllData, loadExternalData]);

  const handleCreateCita = async (payload: {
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
  }): Promise<Cita> => {
    const res = await fetch('/api/citas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'No se pudo registrar la cita.');
    }
    await loadAllData();
    showToast(`Cita ${data.codigo} registrada correctamente.`);
    return data;
  };

  const handleChangeEstado = async (citaId: number, estado: AppointmentStatus) => {
    const res = await fetch(`/api/citas/${citaId}/estado`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorBanner(data.error || 'No se pudo cambiar el estado.');
      return;
    }
    await loadAllData();
    showToast(`Cita ${data.codigo} actualizada a "${estado}".`);
  };

  const handleStartAttention = async (citaId: number) => {
    await handleChangeEstado(citaId, 'En Atencion');
  };

  const handleSendReminder = async (citaId: number) => {
    const res = await fetch('/api/externa/recordatorio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cita_id: citaId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorBanner(data.error || 'No se pudo enviar el recordatorio.');
      return;
    }
    await loadAllData();
    showToast(data.detalle || 'Recordatorio procesado.');
  };

  const handleFinishAttention = async (payload: {
    cita_id: number;
    diagnostico: string;
    tratamiento_realizado: string;
    receta: string;
    piezas: ToothFinding[];
    observaciones: string;
    monto_extra_pen: number;
    nota_cobro: string;
  }) => {
    const res = await fetch('/api/atenciones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'No se pudo registrar la atención clínica.');
    }
    await loadAllData();
    setSelectedCitaId(null);
    showToast(
      `Atención guardada. Orden de cobro (S/ ${Number(data.pago.monto_pen).toFixed(2)}) enviada a Caja.`
    );
  };

  const handleCollectPayment = async (
    pagoId: number,
    metodo_pago: PaymentMethod
  ): Promise<Pago> => {
    const res = await fetch(`/api/pagos/${pagoId}/cobrar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ metodo_pago }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'No se pudo procesar el cobro.');
    }
    await loadAllData();
    showToast(`Pago registrado: Comprobante ${data.numero_comprobante}.`);
    return data;
  };

  const citasOdontologo = useMemo(() => {
    if (selectedOdontologoId === 'all') return citas;
    return citas.filter((c) => c.odontologo_id === selectedOdontologoId);
  }, [citas, selectedOdontologoId]);

  const enEsperaCount = citasOdontologo.filter(
    (c) => c.estado === 'En Espera' || c.estado === 'En Atencion'
  ).length;
  const porCobrarCount = pagos.filter((p) => p.estado === 'Pendiente').length;

  if (activeRole === 'paciente') {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <header className="no-print h-16 px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-4">
          <span className="font-display text-lg font-bold text-slate-900 whitespace-nowrap">
            OdontoFlow
          </span>
          <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
            Portal de Reservas · Clínica Dental Huancayo
          </span>
          <button
            type="button"
            onClick={() => handleChangeRole('recepcionista')}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
          >
            Acceso Personal
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <PortalPacienteView
            odontologos={odontologos}
            servicios={servicios}
            feriados={feriados}
            onCitaBooked={loadAllData}
            onViewReceipt={(p) => setActiveReceipt(p)}
          />
        </main>

        <ReceiptModal pago={activeReceipt} onClose={() => setActiveReceipt(null)} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
      <Sidebar
        activeRole={activeRole}
        activeTab={activeTab}
        odontologos={odontologos}
        selectedOdontologoId={selectedOdontologoId}
        onChangeRole={handleChangeRole}
        onSelectTab={setActiveTab}
        onSelectOdontologo={setSelectedOdontologoId}
        counts={{ enEspera: enEsperaCount, porCobrar: porCobrarCount }}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeRole={activeRole}
          activeTab={activeTab}
          onOpenNewCita={() => setNewCitaModalOpen(true)}
          onRefreshData={() => void loadAllData()}
        />

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-4">
          {errorBanner && (
            <div
              role="alert"
              className="no-print flex items-center justify-between gap-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm"
            >
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner('')}
                className="text-xs font-semibold underline shrink-0"
              >
                Ocultar
              </button>
            </div>
          )}

          {toastMsg && (
            <div
              role="status"
              className="no-print p-3 rounded-lg bg-teal-50 border border-teal-200 text-teal-900 text-sm font-medium"
            >
              {toastMsg}
            </div>
          )}

          {activeRole === 'recepcionista' && activeTab === 'recepcion' && (
            <ReceptionView
              citas={citas}
              pendingPaymentsCount={porCobrarCount}
              loading={loading}
              onChangeEstado={handleChangeEstado}
              onGoToCaja={() => setActiveTab('caja')}
              onSendReminder={handleSendReminder}
              onOpenNewCita={() => setNewCitaModalOpen(true)}
            />
          )}

          {activeRole === 'recepcionista' && activeTab === 'caja' && (
            <CajaView
              pagos={pagos}
              exchangeRate={exchangeRate}
              onRefreshRate={loadExternalData}
              onCollectPayment={handleCollectPayment}
              onViewReceipt={(p) => setActiveReceipt(p)}
            />
          )}

          {activeRole === 'odontologo' && activeTab === 'consultorio' && (
            <ConsultorioView
              citas={citasOdontologo}
              selectedCitaId={selectedCitaId}
              onSelectCita={(c) => setSelectedCitaId(c.id)}
              onStartAttention={handleStartAttention}
              onFinishAttention={handleFinishAttention}
            />
          )}

          {activeTab === 'pacientes' && (
            <PacientesView
              pacientes={pacientes}
              servicios={servicios}
              exchangeRate={exchangeRate}
            />
          )}
        </main>
      </div>

      <NewAppointmentModal
        isOpen={newCitaModalOpen}
        onClose={() => setNewCitaModalOpen(false)}
        odontologos={odontologos}
        servicios={servicios}
        feriados={feriados}
        onSubmit={async (payload) => {
          await handleCreateCita(payload);
        }}
      />

      <ReceiptModal pago={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}