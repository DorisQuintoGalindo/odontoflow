import {
  CalendarCheck,
  CreditCard,
  Globe,
  Stethoscope,
  Users,
} from 'lucide-react';
import type { Usuario, WorkspaceRole } from '../types/clinic';

export type ActiveTab = 'recepcion' | 'consultorio' | 'caja' | 'pacientes';

interface SidebarProps {
  activeRole: Exclude<WorkspaceRole, 'paciente'>;
  activeTab: ActiveTab;
  odontologos: Usuario[];
  selectedOdontologoId: number | 'all';
  onChangeRole: (role: WorkspaceRole) => void;
  onSelectTab: (tab: ActiveTab) => void;
  onSelectOdontologo: (id: number | 'all') => void;
  counts: {
    enEspera: number;
    porCobrar: number;
  };
}

export function Sidebar({
  activeRole,
  activeTab,
  odontologos,
  selectedOdontologoId,
  onChangeRole,
  onSelectTab,
  onSelectOdontologo,
  counts,
}: SidebarProps) {
  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof CalendarCheck;
    badge?: number;
  }> =
    activeRole === 'recepcionista'
      ? [
          { id: 'recepcion', label: 'Mostrador y Agenda', icon: CalendarCheck },
          { id: 'caja', label: 'Caja y Cobros', icon: CreditCard, badge: counts.porCobrar },
          { id: 'pacientes', label: 'Pacientes y Tarifas', icon: Users },
        ]
      : [
          {
            id: 'consultorio',
            label: 'Sala de Espera',
            icon: Stethoscope,
            badge: counts.enEspera,
          },
          { id: 'pacientes', label: 'Pacientes y Tarifas', icon: Users },
        ];

  return (
    <aside className="no-print w-full md:w-64 shrink-0 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between">
      <div>
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            OdontoFlow
          </span>
          <span className="text-xs font-medium text-teal-700 whitespace-nowrap">
            {activeRole === 'recepcionista' ? 'Recepción' : 'Consultorio'}
          </span>
        </div>

        <div className="p-3 border-b border-slate-200 space-y-2">
          <p className="px-1 text-xs font-medium text-slate-500">Vista por Rol</p>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Cambiar vista por rol">
            <button
              type="button"
              onClick={() => onChangeRole('recepcionista')}
              className={`px-2 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                activeRole === 'recepcionista'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Recepción
            </button>
            <button
              type="button"
              onClick={() => onChangeRole('odontologo')}
              className={`px-2 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                activeRole === 'odontologo'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Doctor
            </button>
            <button
              type="button"
              onClick={() => onChangeRole('paciente')}
              className="px-2 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1"
            >
              <Globe className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Paciente</span>
            </button>
          </div>

          {activeRole === 'odontologo' && (
            <div className="pt-1">
              <label htmlFor="select-odontologo-activo" className="block px-1 text-xs font-medium text-slate-500 mb-1">
                Odontólogo activo
              </label>
              <select
                id="select-odontologo-activo"
                value={selectedOdontologoId}
                onChange={(e) =>
                  onSelectOdontologo(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white text-slate-800 focus:outline-none focus:border-teal-700"
              >
                <option value="all">Todos los consultorios</option>
                {odontologos.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nombre}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <nav aria-label="Navegación del rol" className="p-3 flex md:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center justify-between gap-2 md:gap-3 px-2.5 py-2 md:px-3 md:py-2.5 rounded-lg text-xs md:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                  isActive
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`font-mono-tabular text-xs font-semibold px-1.5 py-0.5 rounded ${
                      isActive ? 'bg-teal-800 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="hidden md:block p-4 border-t border-slate-200 text-xs text-slate-500">
        <p className="font-medium text-slate-700">
          {activeRole === 'recepcionista' ? 'Mostrador · Lucía Quispe' : 'Área Clínica · Odontología'}
        </p>
        <p className="mt-0.5">Clínica Dental OdontoFlow · Huancayo</p>
      </div>
    </aside>
  );
}