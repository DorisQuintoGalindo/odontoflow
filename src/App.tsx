import { useCallback, useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { LoginView } from './components/LoginView';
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
  AuthUser,
  CanjePremio,
  Cita,
  ExchangeRateInfo,
  GamificacionPaciente,
  HolidayInfo,
  Paciente,
  Pago,
  PaymentMethod,
  Servicio,
  ToothFinding,
  Usuario,
} from './types/clinic';

export default function App() {
  // Sesión autenticada en memoria (sin acceso abierto ni bypass por URL)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('recepcion');

  const [citas, setCitas] = useState<Cita[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [odontologos, setOdontologos] = useState<Usuario[]>([]);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [gamificacion, setGamificacion] = useState<GamificacionPaciente | null>(null);
  const [exchangeRate, setExchangeRate] = useState<ExchangeRateInfo | null>(null);
  const [feriados, setFeriados] = useState<HolidayInfo[]>([]);

  const [loading, setLoading] = useState(false);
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

  const handleLogout = useCallback(() => {
    setToken(null);
    setUser(null);
    setCitas([]);
    setPacientes([]);
    setPagos([]);
    setOdontologos([]);
    setServicios([]);
    setGamificacion(null);
    setSelectedCitaId(null);
    setActiveReceipt(null);
    setNewCitaModalOpen(false);
    setErrorBanner('');
    setToastMsg('');
  }, []);

  const authFetch = useCallback(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const headers = new Headers(init?.headers || {});
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const res = await fetch(input, { ...init, headers });
      if (res.status === 401) {
        handleLogout();
      }
      return res;
    },
    [token, handleLogout]
  );

  const handleAuthenticated = (newToken: string, authUser: AuthUser) => {
    setToken(newToken);
    setUser(authUser);
    setErrorBanner('');
    if (authUser.rol === 'odontologo') {
      setActiveTab('consultorio');
    } else if (authUser.rol === 'recepcionista') {
      setActiveTab('recepcion');
    }
  };

  const loadRoleData = useCallback(async () => {
    if (!token || !user) return;
    setLoading(true);
    setErrorBanner('');
    try {
      if (user.rol === 'paciente') {
        const res = await authFetch('/api/portal/mis-datos');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error al cargar tu portal.');
        setCitas(data.citas || []);
        setPagos(data.pagos || []);
        setOdontologos(data.odontologos || []);
        setServicios(data.servicios || []);
        setGamificacion(data.gamificacion || null);
      } else if (user.rol === 'recepcionista') {
        const [catRes, citasRes, pagosRes] = await Promise.all([
          authFetch('/api/catalogos'),
          authFetch('/api/citas'),
          authFetch('/api/pagos'),
        ]);
        if (!catRes.ok || !citasRes.ok || !pagosRes.ok) {
          throw new Error('Error al cargar los datos de recepción y caja.');
        }
        const [catData, citasData, pagosData] = await Promise.all([
          catRes.json(),
          citasRes.json(),
          pagosRes.json(),
        ]);
        setOdontologos(catData.odontologos || []);
        setServicios(catData.servicios || []);
        setCitas(citasData || []);
        setPagos(pagosData || []);
        setPacientes([]);
      } else if (user.rol === 'odontologo') {
        const [catRes, citasRes, pacRes] = await Promise.all([
          authFetch('/api/catalogos'),
          authFetch('/api/citas'),
          authFetch('/api/pacientes'),
        ]);
        if (!catRes.ok || !citasRes.ok || !pacRes.ok) {
          throw new Error('Error al cargar la sala de espera y directorio clínico.');
        }
        const [catData, citasData, pacData] = await Promise.all([
          catRes.json(),
          citasRes.json(),
          pacRes.json(),
        ]);
        setOdontologos(catData.odontologos || []);
        setServicios(catData.servicios || []);
        setCitas(citasData || []);
        setPacientes(pacData || []);
        setPagos([]);
      }
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [token, user, authFetch]);

  const loadExternalData = useCallback(async () => {
    if (!token || !user) return;
    try {
      const holRes = await authFetch('/api/externa/feriados?anio=2026');
      if (holRes.ok) {
        const holData = await holRes.json();
        setFeriados(holData.holidays || []);
      }
      if (user.rol === 'recepcionista' || user.rol === 'odontologo') {
        const rateRes = await authFetch('/api/externa/tipo-cambio');
        if (rateRes.ok) {
          setExchangeRate(await rateRes.json());
        }
      }
    } catch {
      // Los respaldos ya están cubiertos en el servidor
    }
  }, [token, user, authFetch]);

  useEffect(() => {
    if (token && user) {
      void loadRoleData();
      void loadExternalData();
    }
  }, [token, user, loadRoleData, loadExternalData]);

  // Bloqueo total si no hay sesión activa
  if (!token || !user) {
    return <LoginView onAuthenticated={handleAuthenticated} />;
  }

  const handleBookPortalCita = async (payload: {
    odontologo_id: number;
    servicio_id: number;
    fecha: string;
    hora: string;
    motivo: string;
  }): Promise<Cita> => {
    const res = await authFetch('/api/portal/reservar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'No se pudo confirmar tu reserva.');
    }
    await loadRoleData();
    return data;
  };

  const handleRedeemReward = async (premioId: string): Promise<CanjePremio> => {
    const res = await authFetch('/api/portal/canjear-premio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ premio_id: premioId }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'No se pudo canjear el premio.');
    }
    if (data.gamificacion) {
      setGamificacion(data.gamificacion);
    } else {
      await loadRoleData();
    }
    return data.canje;
  };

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
    const res = await authFetch('/api/citas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'No se pudo registrar la cita.');
    }
    await loadRoleData();
    showToast(`Cita ${data.codigo} registrada correctamente.`);
    return data;
  };

  const handleChangeEstado = async (citaId: number, estado: AppointmentStatus) => {
    const res = await authFetch(`/api/citas/${citaId}/estado`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorBanner(data.error || 'No se pudo cambiar el estado.');
      return;
    }
    await loadRoleData();
    showToast(`Cita ${data.codigo} actualizada a "${estado}".`);
  };

  const handleStartAttention = async (citaId: number) => {
    await handleChangeEstado(citaId, 'En Atencion');
  };

  const handleSendReminder = async (citaId: number) => {
    const res = await authFetch('/api/externa/recordatorio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cita_id: citaId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorBanner(data.error || 'No se pudo enviar el recordatorio.');
      return;
    }
    await loadRoleData();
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
    const res = await authFetch('/api/atenciones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'No se pudo registrar la atención clínica.');
    }
    await loadRoleData();
    setSelectedCitaId(null);
    showToast(
      `Atención guardada. Orden de cobro (S/ ${Number(data.pago.monto_pen).toFixed(2)}) enviada a Caja.`
    );
  };

  const handleCollectPayment = async (
    pagoId: number,
    metodo_pago: PaymentMethod
  ): Promise<Pago> => {
    const res = await authFetch(`/api/pagos/${pagoId}/cobrar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ metodo_pago }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'No se pudo procesar el cobro.');
    }
    await loadRoleData();
    showToast(
      `Pago registrado (${data.numero_comprobante}). +${data.puntos_ganados_visita ?? 0} pts abonados.`
    );
    return data;
  };

  // Vista aislada del Paciente autenticado (sin barra lateral ni acceso clínico interno)
  if (user.rol === 'paciente') {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <header className="no-print h-16 px-4 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-4">
          <span className="font-display text-lg font-bold text-slate-900 whitespace-nowrap">
            OdontoFlow
          </span>
          <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
            Portal del Paciente · {user.nombre}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Cerrar Sesión</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          {errorBanner && (
            <div
              role="alert"
              className="max-w-3xl mx-auto mb-4 flex items-center justify-between gap-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm"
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

          <PortalPacienteView
            user={user}
            odontologos={odontologos}
            servicios={servicios}
            feriados={feriados}
            citas={citas}
            pagos={pagos}
            gamificacion={gamificacion}
            loading={loading}
            onBookCita={handleBookPortalCita}
            onRedeemReward={handleRedeemReward}
            onViewReceipt={(p) => setActiveReceipt(p)}
          />
        </main>

        <ReceiptModal pago={activeReceipt} onClose={() => setActiveReceipt(null)} />
      </div>
    );
  }

  const enEsperaCount = citas.filter(
    (c) => c.estado === 'En Espera' || c.estado === 'En Atencion'
  ).length;
  const porCobrarCount = pagos.filter((p) => p.estado === 'Pendiente').length;

  const effectiveTab: ActiveTab =
    user.rol === 'recepcionista'
      ? activeTab === 'caja'
        ? 'caja'
        : 'recepcion'
      : activeTab === 'pacientes'
      ? 'pacientes'
      : 'consultorio';

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
      <Sidebar
        user={user}
        activeTab={effectiveTab}
        onSelectTab={setActiveTab}
        onLogout={handleLogout}
        counts={{ enEspera: enEsperaCount, porCobrar: porCobrarCount }}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          user={user}
          activeTab={effectiveTab}
          onOpenNewCita={() => setNewCitaModalOpen(true)}
          onRefreshData={() => void loadRoleData()}
          onLogout={handleLogout}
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

          {user.rol === 'recepcionista' && effectiveTab === 'recepcion' && (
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

          {user.rol === 'recepcionista' && effectiveTab === 'caja' && (
            <CajaView
              pagos={pagos}
              exchangeRate={exchangeRate}
              onRefreshRate={loadExternalData}
              onCollectPayment={handleCollectPayment}
              onViewReceipt={(p) => setActiveReceipt(p)}
            />
          )}

          {user.rol === 'odontologo' && effectiveTab === 'consultorio' && (
            <ConsultorioView
              citas={citas}
              selectedCitaId={selectedCitaId}
              authFetch={authFetch}
              onSelectCita={(c) => setSelectedCitaId(c.id)}
              onStartAttention={handleStartAttention}
              onFinishAttention={handleFinishAttention}
            />
          )}

          {user.rol === 'odontologo' && effectiveTab === 'pacientes' && (
            <PacientesView
              pacientes={pacientes}
              servicios={servicios}
              exchangeRate={exchangeRate}
              authFetch={authFetch}
            />
          )}
        </main>
      </div>

      {user.rol === 'recepcionista' && (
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
      )}

      <ReceiptModal pago={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}
