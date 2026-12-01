# Guía Paso a Paso en VS Code, Base de Datos, APIs y Despliegue en la Nube — OdontoFlow

---

## PARTE 1: CONSTRUCCIÓN EN LOCAL (VS CODE)

### 1. Estructura exacta de carpetas y archivos
Crea una carpeta llamada `odontoflow` y ábrela en VS Code con esta estructura:

```text
odontoflow/
├── database/
│   └── schema.sql
├── docs/
│   ├── INFORME_FINAL.md
│   └── GUIA_VSCODE_DESPLIEGUE.md
├── server/
│   ├── db.ts
│   └── externalApis.ts
├── src/
│   ├── components/
│   │   ├── CajaView.tsx
│   │   ├── ConsultorioView.tsx
│   │   ├── NewAppointmentModal.tsx
│   │   ├── PacientesView.tsx
│   │   ├── PortalPacienteView.tsx
│   │   ├── ReceiptModal.tsx
│   │   ├── ReceptionView.tsx
│   │   ├── Sidebar.tsx
│   │   └── TopBar.tsx
│   ├── types/
│   │   └── clinic.ts
│   ├── utils/
│   │   ├── clinicRules.ts
│   │   └── clinicRules.test.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .env
├── .env.example
├── .gitignore
├── index.html
├── metadata.json
├── package.json
├── server.ts
├── tsconfig.json
└── vite.config.ts
```

### 2. Comandos exactos de terminal para inicializar e instalar dependencias
Abre la terminal integrada en VS Code (`Ctrl + ñ` o menú `Terminal -> Nuevo Terminal`) y ejecuta en orden:

```bash
# 1. Inicializar proyecto Node (si empezaste desde una carpeta vacía)
npm init -y

# 2. Instalar dependencias principales (Frontend + Backend + Base de datos)
npm install react react-dom express cors dotenv pg lucide-react

# 3. Instalar dependencias de desarrollo (TypeScript, Vite, Tailwind CSS v4 y tsx)
npm install -D typescript vite @vitejs/plugin-react @tailwindcss/vite tailwindcss tsx @types/node @types/react @types/react-dom @types/express @types/cors
```

### 3. Configurar y conectar la Base de Datos PostgreSQL en local
1. Instala **PostgreSQL** en tu computadora (o usa **pgAdmin 4** / `psql`).
2. Crea una base de datos llamada `odontoflow`:
   ```sql
   CREATE DATABASE odontoflow;
   ```
3. Ejecuta el contenido completo del archivo `database/schema.sql` dentro de la base de datos `odontoflow` (en pgAdmin haz clic derecho en `odontoflow -> Query Tool`, pega el contenido de `database/schema.sql` y presiona **Execute / F5**).
4. Copia el archivo `.env.example` y guárdalo como `.env` en la raíz de tu proyecto:
   ```env
   PORT=3000
   DATABASE_URL="postgresql://postgres:TU_CLAVE_AQUI@localhost:5432/odontoflow"
   EXCHANGERATE_API_KEY=""
   RESEND_API_KEY=""
   APP_URL="http://localhost:3000"
   ```
   *(Nota: Si dejas `DATABASE_URL` vacío mientras pruebas, OdontoFlow creará automáticamente `database/local-data.json` para que puedas probar toda la web al instante).*

### 4. Cómo obtener las credenciales (API Keys) y conectar las APIs online
1. **ExchangeRate-API (Tipo de cambio PEN a USD):**
   - Entra a [https://www.exchangerate-api.com/](https://www.exchangerate-api.com/), haz clic en **Get Free Key**, escribe tu correo y copia tu API Key gratuita.
   - Pégala en `.env` en `EXCHANGERATE_API_KEY="tu_clave"`.
   - Si no pones clave, `server/externalApis.ts` usa automáticamente `https://open.er-api.com/v6/latest/PEN` con un tiempo límite de 4.5 segundos y valor de respaldo en caché si falla la red.
2. **Nager.Date Public Holidays API (Feriados de Perú):**
   - Es una API pública sin API Key (`https://date.nager.at/api/v3/PublicHolidays/2026/PE`).
   - En `server/externalApis.ts` ya incluye manejo de errores con `try/catch` y respaldo local de feriados fijos de Perú.
3. **Resend API (Envío de correos de recordatorio):**
   - Crea una cuenta gratuita en [https://resend.com/](https://resend.com/), ve a **API Keys -> Create API Key** y copia la clave que empieza por `re_...`.
   - Pégala en `.env` en `RESEND_API_KEY="re_..."`.

### 5. Ejecutar y probar en local
```bash
# Ejecutar pruebas unitarias
npm test

# Levantar el servidor (Backend + Frontend juntos en el puerto 3000)
npm run dev
```
Abre tu navegador en `http://localhost:3000`.

---

## PARTE 2: SUBIR EL PROYECTO A INTERNET (PRODUCCIÓN)

### 1. Preparación para producción
Antes de subir a GitHub, verifica estos 3 puntos:
1. En `.gitignore` deben estar excluidos `.env`, `node_modules/`, `dist/` y `database/local-data.json` para no subir contraseñas ni archivos pesados.
2. En `package.json`, asegúrate de tener los scripts de compilación y arranque:
   - `"build": "vite build"`
   - `"start": "NODE_ENV=production tsx server.ts"`
3. Ejecuta `npm run build` en tu terminal para comprobar que Vite compila `dist/` sin errores.

### 2. Subida a GitHub desde VS Code
1. Crea un repositorio nuevo en [https://github.com/new](https://github.com/new) llamado `odontoflow` (déjalo vacío, sin README ni .gitignore).
2. Ejecuta estos comandos en la terminal de VS Code:
   ```bash
   git init
   git add .
   git commit -m "Proyecto final OdontoFlow completo"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/odontoflow.git
   git push -u origin main
   ```

### 3. Base de datos en la nube (Neon o Supabase - Gratis)
1. Entra a [https://neon.tech/](https://neon.tech/) (o [https://supabase.com/](https://supabase.com/)) e inicia sesión con tu cuenta de GitHub.
2. Crea un proyecto nuevo llamado `odontoflow-db`.
3. Abre el **SQL Editor** en la web de Neon o Supabase, pega todo el contenido de `database/schema.sql` y ejecútalo para crear las 6 tablas y los datos iniciales.
4. Copia tu **Connection String** (ejemplo: `postgresql://usuario:clave@ep-xxx.us-east-2.aws.neon.tech/neondb?sslmode=require`).

### 4. Despliegue del Backend + Frontend en Render (Plan Gratuito)
Como `server.ts` sirve tanto las rutas `/api/*` como la carpeta compilada `dist/` en producción, puedes desplegar todo en un solo servicio gratuito en **Render**:
1. Entra a [https://render.com/](https://render.com/) e inicia sesión con GitHub.
2. Haz clic en **New + -> Web Service** y selecciona tu repositorio `odontoflow`.
3. Configura los campos exactamente así:
   - **Runtime:** `Node`
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
4. Baja hasta **Environment Variables** y agrega una por una:
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = *(pega aquí tu URL de Neon o Supabase)*
   - `EXCHANGERATE_API_KEY` = *(tu clave de ExchangeRate-API, o déjala vacía)*
   - `RESEND_API_KEY` = *(tu clave de Resend si la tienes)*
   - `APP_URL` = `https://odontoflow.onrender.com` *(la URL que te asigne Render)*
5. Haz clic en **Create Web Service** y espera 2 a 4 minutos a que termine el despliegue.
*(Nota: Si en Render ves que `tsx` no se encuentra en producción porque estaba en `devDependencies`, mueve `tsx` a `dependencies` ejecutando `npm install tsx` antes de hacer `git push`).*

### 5. Pruebas en producción
1. Abre la URL pública que te dio Render (ej. `https://odontoflow.onrender.com/api/health`). Debe responder `{"ok":true,"database":"postgresql"}`.
2. Entra a la página principal y realiza una prueba completa:
   - Crea una nueva cita desde **Portal del Paciente**.
   - Recarga el navegador (`F5`) y confirma que la cita sigue guardada en PostgreSQL.
   - Pasa la cita a **En Espera**, atiéndela en **Consultorio** y cóbrala en **Caja**.
3. Abre las herramientas de desarrollador (`F12 -> pestaña Network / Red`) para comprobar que todas las peticiones `/api/...` devuelven código `200` o `201` sin errores de CORS ni rutas rotas.
