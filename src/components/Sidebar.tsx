import {
  CalendarCheck,
  CreditCard,
  LogOut,
  Stethoscope,
  Users,
} from 'lucide-react';
import type { AuthUser } from '../types/clinic';

export type ActiveTab = 'recepcion' | 'consultorio' | 'caja' | 'pacientes';

interface SidebarProps {
  user: AuthUser;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onLogout: () => void;
  counts: {
    enEspera: number;
    porCobrar: number;
  };
}

export function Sidebar({
  user,
  activeTab,
  onSelectTab,
  onLogout,
  counts,
}: SidebarProps) {
  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof CalendarCheck;
    badge?: number;
  }> =
    user.rol === 'recepcionista'
      ? [
          { id: 'recepcion', label: 'Mostrador y Agenda', icon: CalendarCheck },
          { id: 'caja', label: 'Caja y Cobros', icon: CreditCard, badge: counts.porCobrar },
        ]
      : [
          {
            id: 'consultorio',
            label: 'Sala de Espera',
            icon: Stethoscope,
            badge: counts.enEspera,
          },
          { id: 'pacientes', label: 'Directorio de Pacientes', icon: Users },
        ];

  return (
    <aside className="no-print w-full md:w-64 shrink-0 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between">
      <div>
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            OdontoFlow
          </span>
          <span className="text-xs font-medium text-teal-700 whitespace-nowrap">
            {user.rol === 'recepcionista' ? 'Recepción' : 'Consultorio'}
          </span>
        </div>

        {/* Sesión activa del personal */}
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
          <p className="text-xs font-semibold text-slate-900 truncate">{user.nombre}</p>
          <p className="text-xs text-slate-500 mt-0.5 font-mono-tabular">
            DNI {user.dni} · {user.rol === 'recepcionista' ? 'Recepcionista' : 'Odontólogo'}
          </p>
          {user.especialidad && (
            <p className="text-xs text-slate-500 mt-0.5 truncate">{user.especialidad}</p>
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

      <div className="hidden md:block p-4 border-t border-slate-200 space-y-3">
        <button
          type="button"
          onClick={onLogout}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Cerrar Sesión</span>
        </button>
        <p className="text-xs text-slate-400 text-center">Clínica Dental OdontoFlow</p>
      </div>
    </aside>
  );
}
