import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { db } from './server/db';
import {
  enviarRecordatorioCorreo,
  obtenerFeriadosPeru,
  obtenerTipoCambioPenUsd,
} from './server/externalApis';
import {
  convertirPenAUsd,
  validarDocumento,
  validarTelefono,
} from './src/utils/clinicRules';
import type { AppointmentStatus, PaymentMethod, ToothFinding } from './src/types/clinic';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const dbStatus = await db.init();
  const app = express();

  const allowedOrigin = process.env.APP_URL?.trim();
  app.use(
    cors({
      origin: isProduction && allowedOrigin ? [allowedOrigin, 'http://localhost:3000'] : true,
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, database: dbStatus.mode });
  });

  app.get('/api/catalogos', async (_req, res) => {
    try {
      const catalogos = await db.getCatalogos();
      res.json(catalogos);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.get('/api/pacientes', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const pacientes = await db.getPacientes(q);
      res.json(pacientes);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.get('/api/pacientes/dni/:dni', async (req, res) => {
    try {
      const check = validarDocumento(req.params.dni);
      if (!check.valido) {
        return res.status(400).json({ error: check.mensaje });
      }
      const paciente = await db.getPacienteByDni(req.params.dni);
      if (!paciente) {
        return res.status(404).json({ error: 'Paciente no encontrado con ese DNI.' });
      }
      const citas = await db.getCitas({ dni: paciente.dni });
      const pagos = (await db.getPagos()).filter((p) => p.paciente_id === paciente.id);
      res.json({ paciente, citas, pagos });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.get('/api/portal/verificar-dni/:dni', async (req, res) => {
    try {
      const check = validarDocumento(req.params.dni);
      if (!check.valido) {
        return res.status(400).json({ error: check.mensaje });
      }
      const paciente = await db.getPacienteByDni(req.params.dni);
      if (!paciente) {
        return res.json({ registrado: false });
      }
      const primerNombre = paciente.nombres.split(' ')[0] || paciente.nombres;
      res.json({
        registrado: true,
        nombre_saludo: primerNombre,
      });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.post('/api/portal/reservar', async (req, res) => {
    try {
      const { dni, nombres, telefono, correo, odontologo_id, servicio_id, fecha, hora, motivo } =
        req.body as {
          dni: string;
          nombres?: string;
          telefono?: string;
          correo?: string;
          odontologo_id: number;
          servicio_id: number;
          fecha: string;
          hora: string;
          motivo?: string;
        };

      const dniCheck = validarDocumento(dni || '');
      if (!dniCheck.valido) {
        return res.status(400).json({ error: dniCheck.mensaje });
      }
      if (!fecha || !hora || !odontologo_id || !servicio_id) {
        return res.status(400).json({
          error: 'Selecciona el tratamiento, especialista, fecha y hora.',
        });
      }

      let paciente = await db.getPacienteByDni(dni);
      if (!paciente) {
        if (!nombres || nombres.trim().length < 3) {
          return res.status(400).json({
            error: 'Es tu primera visita con este DNI. Ingresa tu nombre completo.',
          });
        }
        const telCheck = validarTelefono(telefono || '');
        if (!telCheck.valido) {
          return res.status(400).json({ error: telCheck.mensaje });
        }
        paciente = await db.createOrUpdatePaciente({
          dni,
          nombres,
          telefono: telefono || '',
          correo,
        });
      }

      const cita = await db.createCita({
        paciente_id: paciente.id,
        odontologo_id: Number(odontologo_id),
        servicio_id: Number(servicio_id),
        fecha,
        hora,
        motivo: motivo || 'Reserva desde Portal del Paciente',
      });

      res.status(201).json(cita);
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.get('/api/citas', async (req, res) => {
    try {
      const fecha = typeof req.query.fecha === 'string' ? req.query.fecha : undefined;
      const estado = typeof req.query.estado === 'string' ? req.query.estado : undefined;
      const odontologoId = req.query.odontologo_id ? Number(req.query.odontologo_id) : undefined;
      const citas = await db.getCitas({ fecha, estado, odontologo_id: odontologoId });
      res.json(citas);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.post('/api/citas', async (req, res) => {
    try {
      const {
        dni,
        nombres,
        telefono,
        correo,
        alergias,
        odontologo_id,
        servicio_id,
        fecha,
        hora,
        motivo,
      } = req.body as {
        dni: string;
        nombres: string;
        telefono: string;
        correo?: string;
        alergias?: string;
        odontologo_id: number;
        servicio_id: number;
        fecha: string;
        hora: string;
        motivo?: string;
      };

      const dniCheck = validarDocumento(dni || '');
      if (!dniCheck.valido) {
        return res.status(400).json({ error: dniCheck.mensaje });
      }
      if (!nombres || nombres.trim().length < 3) {
        return res.status(400).json({ error: 'Ingresa el nombre completo del paciente.' });
      }
      const telCheck = validarTelefono(telefono || '');
      if (!telCheck.valido) {
        return res.status(400).json({ error: telCheck.mensaje });
      }
      if (!fecha || !hora || !odontologo_id || !servicio_id) {
        return res.status(400).json({
          error: 'Debes seleccionar odontólogo, servicio, fecha y hora para la cita.',
        });
      }

      const paciente = await db.createOrUpdatePaciente({
        dni,
        nombres,
        telefono,
        correo,
        alergias,
      });

      const cita = await db.createCita({
        paciente_id: paciente.id,
        odontologo_id: Number(odontologo_id),
        servicio_id: Number(servicio_id),
        fecha,
        hora,
        motivo: motivo || 'Consulta odontológica',
      });

      res.status(201).json(cita);
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.patch('/api/citas/:id/estado', async (req, res) => {
    try {
      const citaId = Number(req.params.id);
      const { estado } = req.body as { estado: AppointmentStatus };
      const updated = await db.updateCitaEstado(citaId, estado);
      res.json(updated);
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.get('/api/historias/:pacienteId', async (req, res) => {
    try {
      const pacienteId = Number(req.params.pacienteId);
      const historias = await db.getHistoriasByPaciente(pacienteId);
      res.json(historias);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.post('/api/atenciones', async (req, res) => {
    try {
      const {
        cita_id,
        diagnostico,
        tratamiento_realizado,
        receta,
        piezas,
        observaciones,
        monto_extra_pen,
        nota_cobro,
      } = req.body as {
        cita_id: number;
        diagnostico: string;
        tratamiento_realizado: string;
        receta?: string;
        piezas?: ToothFinding[];
        observaciones?: string;
        monto_extra_pen?: number;
        nota_cobro?: string;
      };

      if (!cita_id || !diagnostico?.trim() || !tratamiento_realizado?.trim()) {
        return res.status(400).json({
          error: 'El diagnóstico y el tratamiento realizado son obligatorios.',
        });
      }

      const resultado = await db.registrarAtencionClinica({
        cita_id: Number(cita_id),
        diagnostico,
        tratamiento_realizado,
        receta: receta || '',
        piezas: Array.isArray(piezas) ? piezas : [],
        observaciones: observaciones || '',
        monto_extra_pen: Number(monto_extra_pen || 0),
        nota_cobro: nota_cobro || '',
      });

      res.status(201).json(resultado);
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.get('/api/pagos', async (_req, res) => {
    try {
      const pagos = await db.getPagos();
      res.json(pagos);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.post('/api/pagos/:id/cobrar', async (req, res) => {
    try {
      const pagoId = Number(req.params.id);
      const { metodo_pago } = req.body as { metodo_pago: PaymentMethod };
      if (!metodo_pago) {
        return res.status(400).json({ error: 'Selecciona un método de pago.' });
      }
      const pagos = await db.getPagos();
      const target = pagos.find((p) => p.id === pagoId);
      if (!target) {
        return res.status(404).json({ error: 'Cobro no encontrado.' });
      }

      const exchange = await obtenerTipoCambioPenUsd();
      const montoUsd = convertirPenAUsd(target.monto_pen, exchange.rate);

      const pagado = await db.registrarPago({
        pago_id: pagoId,
        metodo_pago,
        tipo_cambio_usado: exchange.rate,
        monto_usd: montoUsd,
      });

      res.json(pagado);
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.get('/api/externa/tipo-cambio', async (_req, res) => {
    const info = await obtenerTipoCambioPenUsd();
    res.json(info);
  });

  app.get('/api/externa/feriados', async (req, res) => {
    const anio = Number(req.query.anio || 2026);
    const data = await obtenerFeriadosPeru(anio);
    res.json(data);
  });

  app.post('/api/externa/recordatorio', async (req, res) => {
    try {
      const { cita_id } = req.body as { cita_id: number };
      const citas = await db.getCitas();
      const cita = citas.find((c) => c.id === Number(cita_id));
      if (!cita) {
        return res.status(404).json({ error: 'Cita no encontrada.' });
      }
      const result = await enviarRecordatorioCorreo({
        correoDestino: cita.paciente_correo || '',
        nombrePaciente: cita.paciente_nombre || 'Paciente',
        codigoCita: cita.codigo,
        fecha: cita.fecha,
        hora: cita.hora,
        servicio: cita.servicio_nombre || 'Atención dental',
      });
      await db.markReminderSent(cita.id);
      res.json(result);
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OdontoFlow escuchando en http://localhost:${PORT} (BD: ${dbStatus.mode})`);
  });
}

startServer().catch((err) => {
  console.error('Error fatal iniciando el servidor:', err);
  process.exit(1);
});