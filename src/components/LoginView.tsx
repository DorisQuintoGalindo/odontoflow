import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import type { AuthUser } from '../types/clinic';

interface LoginViewProps {
  onAuthenticated: (token: string, user: AuthUser) => void;
}

export function LoginView({ onAuthenticated }: LoginViewProps) {
  const [modo, setModo] = useState<'login' | 'registro'>('login');

  // Estado de inicio de sesión
  const [dni, setDni] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Estado de registro de nuevo paciente
  const [regDni, setRegDni] = useState('');
  const [regNombres, setRegNombres] = useState('');
  const [regApellidos, setRegApellidos] = useState('');
  const [regTelefono, setRegTelefono] = useState('');
  const [regCorreo, setRegCorreo] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dni: dni.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo iniciar sesión.');
      }
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dni: regDni.trim(),
          nombres: regNombres.trim(),
          apellidos: regApellidos.trim(),
          telefono: regTelefono.trim(),
          correo: regCorreo.trim(),
          password: regPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo completar el registro.');
      }
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const switchModo = (next: 'login' | 'registro') => {
    setModo(next);
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between p-4 sm:p-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4 py-2">
        <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap">
          OdontoFlow
        </span>
        <span className="text-xs text-slate-500 whitespace-nowrap">
          Clínica Dental · Huancayo
        </span>
      </header>

      <main className="max-w-5xl w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Columna informativa del sistema clínico */}
        <section className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wide text-teal-700">
              Acceso Seguro por Rol
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 leading-tight text-balance">
              Gestión clínica, citas y caja en un solo acceso
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-lg">
              Ingresa con tu número de DNI y contraseña. El sistema redirige automáticamente a tu
              espacio según tu perfil asignado en la clínica.
            </p>
          </div>

          <div className="border-t border-slate-200 pt-5 space-y-3 text-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-slate-900">Pacientes</p>
                <p className="text-xs text-slate-600">
                  Reserva tus citas en línea y revisa tus comprobantes emitidos sin filas en mostrador.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-slate-900">Recepción y Caja</p>
                <p className="text-xs text-slate-600">
                  Control de llegadas a sala de espera, agenda diaria y emisión de boletas electrónicas.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-slate-900">Odontología</p>
                <p className="text-xs text-slate-600">
                  Sala de espera, odontograma FDI, historial de servicios por paciente y órdenes a caja.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Columna de formulario Login / Registro */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div
            role="tablist"
            aria-label="Opciones de acceso"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={modo === 'login'}
              onClick={() => switchModo('login')}
              className={`py-2 px-3 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                modo === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modo === 'registro'}
              onClick={() => switchModo('registro')}
              className={`py-2 px-3 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                modo === 'registro'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Registrarme (Paciente)
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm"
            >
              {error}
            </div>
          )}

          {modo === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Ingresa a tu cuenta
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Usa tu DNI registrado y contraseña para acceder.
                </p>
              </div>

              <div>
                <label htmlFor="login-dni" className="block text-xs font-medium text-slate-700 mb-1">
                  Número de DNI *
                </label>
                <input
                  id="login-dni"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={12}
                  autoComplete="username"
                  value={dni}
                  onChange={(e) => setDni(e.target.value)}
                  placeholder="Ej. 73575054"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 mb-1">
                  Contraseña *
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Ingresa tu contraseña"
                    className="w-full pl-3 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPass ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Verificando acceso...' : 'Iniciar Sesión'}</span>
              </button>

              <p className="text-center text-xs text-slate-600 pt-2">
                ¿No tienes cuenta?{' '}
                <button
                  type="button"
                  onClick={() => switchModo('registro')}
                  className="font-semibold text-teal-700 hover:text-teal-800 underline"
                >
                  Regístrate aquí
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Crear cuenta de paciente
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Regístrate con tu DNI para agendar tus citas odontológicas en línea.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-dni" className="block text-xs font-medium text-slate-700 mb-1">
                    DNI (8 dígitos) *
                  </label>
                  <input
                    id="reg-dni"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={8}
                    value={regDni}
                    onChange={(e) => setRegDni(e.target.value)}
                    placeholder="8 dígitos"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label htmlFor="reg-telefono" className="block text-xs font-medium text-slate-700 mb-1">
                    Teléfono / Celular *
                  </label>
                  <input
                    id="reg-telefono"
                    type="tel"
                    required
                    value={regTelefono}
                    onChange={(e) => setRegTelefono(e.target.value)}
                    placeholder="9XXXXXXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-nombres" className="block text-xs font-medium text-slate-700 mb-1">
                    Nombres *
                  </label>
                  <input
                    id="reg-nombres"
                    type="text"
                    required
                    value={regNombres}
                    onChange={(e) => setRegNombres(e.target.value)}
                    placeholder="Ej. Luciana"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label htmlFor="reg-apellidos" className="block text-xs font-medium text-slate-700 mb-1">
                    Apellidos *
                  </label>
                  <input
                    id="reg-apellidos"
                    type="text"
                    required
                    value={regApellidos}
                    onChange={(e) => setRegApellidos(e.target.value)}
                    placeholder="Ej. Torres Vega"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-correo" className="block text-xs font-medium text-slate-700 mb-1">
                  Correo electrónico *
                </label>
                <input
                  id="reg-correo"
                  type="email"
                  required
                  value={regCorreo}
                  onChange={(e) => setRegCorreo(e.target.value)}
                  placeholder="nombre@correo.pe"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 mb-1">
                  Contraseña (mínimo 6 caracteres) *
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showRegPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Crea una contraseña segura"
                    className="w-full pl-3 pr-10 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-teal-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPass((v) => !v)}
                    aria-label={showRegPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showRegPass ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Registrando cuenta...' : 'Crear Cuenta de Paciente'}</span>
              </button>

              <p className="text-center text-xs text-slate-600 pt-1">
                ¿Ya tienes cuenta?{' '}
                <button
                  type="button"
                  onClick={() => switchModo('login')}
                  className="font-semibold text-teal-700 hover:text-teal-800 underline"
                >
                  Inicia sesión
                </button>
              </p>
            </form>
          )}
        </section>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-slate-400 py-2">
        OdontoFlow · Sistema de Gestión Odontológica
      </footer>
    </div>
  );
}
