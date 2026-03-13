import express, { Router } from 'express';
import request from 'supertest';
import prisma from '../../infrastructure/prisma/client';

const mockPublishRecordCreated = jest.fn();

jest.mock('../../infrastructure/prisma/client', () => ({
  __esModule: true,
  default: {
    employee: {
      findUnique: jest.fn(),
    },
    sede: {
      findUnique: jest.fn(),
    },
    timeRecord: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      deleteMany: jest.fn(),
    },
  },
}));

jest.mock('../../infrastructure/notifications/NotificationPublisher', () => ({
  NotificationPublisher: jest.fn().mockImplementation(() => ({
    publishRecordCreated: mockPublishRecordCreated,
  })),
}));

import { TimeRecordController } from '../controllers/TimeRecordController';
import container from '../serverContainer';

type PrismaMock = {
  employee: { findUnique: jest.Mock };
  sede: { findUnique: jest.Mock };
  timeRecord: {
    create: jest.Mock;
    findFirst: jest.Mock;
    findMany: jest.Mock;
    deleteMany: jest.Mock;
  };
};

const prismaMock = prisma as unknown as PrismaMock;

const crearApp = () => {
  const app = express();
  app.use(express.json());

  const router = Router();
  const controller = new TimeRecordController(container.timeRecordService);

  router.post(
    '/',
    (req, _res, next) => {
      const fileName = req.header('x-photo-filename');
      if (fileName) {
        (req as express.Request & { file?: { filename: string } }).file = { filename: fileName };
      }
      next();
    },
    controller.create,
  );

  app.use('/api/records', router);
  return app;
};

describe('HU002 - Registro de entradas y salidas', () => {
  const app = crearApp();

  beforeEach(() => {
    jest.clearAllMocks();

    prismaMock.employee.findUnique.mockResolvedValue({
      id: 'emp-001',
      name: 'Empleado',
      lastName: 'Prueba',
      cedula: '1234567890',
      isAdmin: false,
      sedeId: 'sede-001',
    });

    prismaMock.sede.findUnique.mockResolvedValue({
      id: 'sede-001',
      name: 'Sede Principal',
      coordinates: '6.2442, -75.5812',
      isActive: true,
    });

    prismaMock.timeRecord.findFirst.mockResolvedValue(null);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('TC-005: Registro de entrada exitoso', async () => {
    // Arrange: Empleado autenticado, sin entrada activa, foto JPG y GPS válidos.
    jest.useFakeTimers().setSystemTime(new Date(2026, 2, 12, 10, 0, 0));

    prismaMock.timeRecord.create.mockImplementation(async ({ data }: any) => ({
      id: 'tr-entrada-001',
      ...data,
    }));

    // Act: Se realiza POST /api/records para registrar entrada.
    const respuesta = await request(app)
      .post('/api/records')
      .set('x-photo-filename', 'evidencia.jpg')
      .send({
        cedula: '1234567890',
        recordType: 'entrada',
        coordinates: '6.2442, -75.5812',
        sedeId: 'sede-001',
      });

    // Assert: HTTP 201 y datos esenciales almacenados (hora, foto, coordenadas).
    expect(respuesta.status).toBe(201);
    expect(respuesta.body.recordType).toBe('entrada');
    expect(respuesta.body.coordinates).toBe('6.2442, -75.5812');
    expect(respuesta.body.photoUrl).toContain('/uploads/');
    expect(mockPublishRecordCreated).not.toHaveBeenCalled();
    expect(prismaMock.timeRecord.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.timeRecord.create.mock.calls[0][0].data.timestamp).toBeDefined();
  });

  it('TC-006: Rechazo de entrada duplicada', async () => {
    // Arrange: Primera entrada válida y segunda entrada rechazada por validación real de entrada activa.
    jest.useFakeTimers().setSystemTime(new Date(2026, 2, 12, 10, 15, 0));

    let consultasUltimoRegistro = 0;
    prismaMock.timeRecord.findFirst.mockImplementation(async ({ where }: any) => {
      if (where?.employeeId && !where?.recordType) {
        consultasUltimoRegistro += 1;
        if (consultasUltimoRegistro === 1) {
          return null;
        }

        return {
          id: 'tr-entrada-activa',
          employeeId: 'emp-001',
          recordType: 'entrada',
          timestamp: new Date(2026, 2, 12, 10, 0, 0),
        };
      }

      return null;
    });

    prismaMock.timeRecord.create.mockImplementation(async ({ data }: any) => {
      return { id: `tr-${Date.now()}`, ...data };
    });

    // Act: Se registra una entrada y luego se intenta registrar otra entrada para el mismo empleado.
    await request(app)
      .post('/api/records')
      .set('x-photo-filename', 'entrada-inicial.jpg')
      .send({
        cedula: '1234567890',
        recordType: 'entrada',
        coordinates: '6.2442, -75.5812',
        sedeId: 'sede-001',
      });

    const segundaRespuesta = await request(app)
      .post('/api/records')
      .set('x-photo-filename', 'entrada-duplicada.jpg')
      .send({
        cedula: '1234567890',
        recordType: 'entrada',
        coordinates: '6.2442, -75.5812',
        sedeId: 'sede-001',
      });

    // Assert: HTTP 400 y mensaje exacto de rechazo por duplicidad.
    expect(segundaRespuesta.status).toBe(400);
    expect(segundaRespuesta.body.message).toBe(
      'Ya existe una entrada activa para este empleado',
    );
    expect(prismaMock.timeRecord.create).toHaveBeenCalledTimes(1);
  });

  it('TC-007: Registro de salida exitoso con cálculo de horas', async () => {
    // Arrange: Empleado con entrada registrada hace 8 horas.
    const ahora = new Date('2026-03-12T18:00:00.000Z');
    jest.useFakeTimers().setSystemTime(ahora);

    prismaMock.timeRecord.findFirst.mockResolvedValue({
      id: 'tr-entrada-previa',
      employeeId: 'emp-001',
      recordType: 'entrada',
      timestamp: new Date('2026-03-12T10:00:00.000Z'),
    });

    prismaMock.timeRecord.create.mockImplementation(async ({ data }: any) => ({
      id: 'tr-salida-001',
      ...data,
      overtimeMin: data.overtimeMin,
    }));

    // Act: Se realiza POST /api/records para registrar salida.
    const respuesta = await request(app)
      .post('/api/records')
      .set('x-photo-filename', 'salida.jpg')
      .send({
        cedula: '1234567890',
        recordType: 'salida',
        coordinates: '6.2442, -75.5812',
        sedeId: 'sede-001',
      });

    // Assert: HTTP 200 y salida con cálculo de horas trabajadas.
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.recordType).toBe('salida');
    expect(respuesta.body.overtimeMin).not.toBeNull();
    expect(respuesta.body.overtimeMin).toBeGreaterThanOrEqual(0);
  });

  it('TC-008: Notificación al administrador por marcación fuera de horario', async () => {
    // Arrange: Hora fuera de turno (02:00 a.m.), empleado autenticado y dependencias listas.
    const horaFueraTurno = new Date(2026, 2, 12, 2, 0, 0);
    jest.useFakeTimers().setSystemTime(horaFueraTurno);

    prismaMock.timeRecord.create.mockImplementation(async ({ data }: any) => ({
      id: 'tr-entrada-madrugada',
      ...data,
    }));

    // Act: Se registra marcación enviando timestamp de madrugada.
    const respuesta = await request(app)
      .post('/api/records')
      .set('x-photo-filename', 'madrugada.jpg')
      .send({
        cedula: '1234567890',
        recordType: 'entrada',
        coordinates: '6.2442, -75.5812',
        sedeId: 'sede-001',
        timestamp: '2026-03-12T02:00:00.000Z',
      });

    // Assert: HTTP 201 y evento de notificación generado.
    expect(respuesta.status).toBe(201);
    expect(mockPublishRecordCreated).toHaveBeenCalledTimes(1);
    expect(mockPublishRecordCreated).toHaveBeenCalledWith(
      expect.objectContaining({
        recordType: 'entrada',
      }),
    );
  });
});
