import { Plus, RefreshCw } from 'lucide-react';
import type { ActiveTab } from './Sidebar';
import type { WorkspaceRole } from '../types/clinic';

interface TopBarProps {
  activeRole: Exclude<WorkspaceRole, 'paciente'>;
  activeTab: ActiveTab;
  onOpenNewCita: () => void;
  onRefreshData: () => void;
}

const TAB_TITLES: Record<ActiveTab, string> = {
  recepcion: 'Mostrador / Recepción y Próximas Citas',
  consultorio: 'Consultorio / Sala de Espera e Historia Clínica',
  caja: 'Mostrador / Caja y Emisión de Boletas',
  pacientes: 'Directorio / Pacientes y Tarifario',
};

export function TopBar({ activeRole, activeTab, onOpenNewCita, onRefreshData }: TopBarProps) {
  const fechaHoy = new Intl.DateTimeFormat('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <header className="no-print h-16 px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-8 shrink-0">
      <div className="min-w-0">
        <h1 className="font-display text-base font-semibold text-slate-900 truncate">
          {TAB_TITLES[activeTab]}
        </h1>
      </div>

      <p className="hidden lg:block text-xs text-slate-500 capitalize whitespace-nowrap shrink-0">
        {fechaHoy}
      </p>

      <div className="shrink-0">
        {activeRole === 'recepcionista' ? (
          <button
            type="button"
            onClick={onOpenNewCita}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Nueva Cita</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onRefreshData}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Actualizar Sala</span>
          </button>
        )}
      </div>
    </header>
  );
}