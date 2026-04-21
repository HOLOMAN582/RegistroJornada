import express from 'express';
import request from 'supertest';
import prisma from '../../infrastructure/prisma/client';

const mockPublish = jest.fn();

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
      findMany: jest.fn(),
    },
  },
}));

jest.mock('../../infrastructure/notifications/NotificationPublisher', () => ({
  NotificationPublisher: jest.fn().mockImplementation(() => ({
    publishRecordCreated: mockPublish,
  })),
}));

import reportRoutes from '../routes/reportRoutes';

type PrismaMock = {
  employee: { findUnique: jest.Mock };
  sede: { findUnique: jest.Mock };
  timeRecord: { findMany: jest.Mock };
};

const prismaMock = prisma as unknown as PrismaMock;

const crearApp = () => {
  const app = express();
  app.use(express.json());
  app.use('/api/reports', reportRoutes);
  return app;
};

describe('HU002 - Registro de entradas y salidas (HU009 - Reportes)', () => {
  const app = crearApp();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('TC-017: Generaci├│n de CSV con m├║ltiples registros (encabezado y filas)', async () => {
    // Arrange: tres registros dentro del rango
    prismaMock.timeRecord.findMany.mockResolvedValue([
      {
        id: 'r1',
        timestamp: new Date('2026-03-10T08:00:00.000Z'),
        recordType: 'entrada',
        coordinates: '6.2,-75.5',
        overtimeMin: 0,
        employee: { name: 'Juan', lastName: 'Perez', cedula: '101' },
        sede: { name: 'Sede A' },
      },
      {
        id: 'r2',
        timestamp: new Date('2026-03-10T12:00:00.000Z'),
        recordType: 'salida',
        coordinates: '6.2,-75.5',
        overtimeMin: 30,
        employee: { name: 'Ana', lastName: 'Gomez', cedula: '102' },
        sede: { name: 'Sede B' },
      },
      {
        id: 'r3',
        timestamp: new Date('2026-03-10T17:00:00.000Z'),
        recordType: 'salida',
        coordinates: '',
        overtimeMin: 0,
        employee: { name: 'Luis', lastName: 'Lopez', cedula: '103' },
        sede: { name: 'Sede A' },
      },
    ]);

    // Act
    const res = await request(app).get('/api/reports/csv').query({ dateFrom: '2026-03-01', dateTo: '2026-03-31' });

    // Assert
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toEqual(expect.stringContaining('text/csv'));
    expect(res.headers['content-disposition']).toEqual(expect.stringContaining('reporte_jornada.csv'));
    const lines = res.text.split('\n');
    expect(lines[0]).toBe('Empleado;Cedula;Sede;Fecha;Tipo;Coordenadas;HorasExtra');
    expect(lines.length).toBe(4); // header + 3 registros
  });

  it('TC-018: Filtrado por empleado devuelve solo registros del empleado solicitado', async () => {
    // Arrange: solo registros del empleado con cedula '102'
    prismaMock.timeRecord.findMany.mockResolvedValue([
      {
        id: 'r2',
        timestamp: new Date('2026-03-10T12:00:00.000Z'),
        recordType: 'salida',
        coordinates: '6.2,-75.5',
        overtimeMin: 30,
        employee: { name: 'Ana', lastName: 'Gomez', cedula: '102' },
        sede: { name: 'Sede B' },
      },
    ]);

    // Act: usar par├ímetro `search` para filtrar por cedula
    const res = await request(app).get('/api/reports/csv').query({ search: '102' });

    // Assert
    expect(res.status).toBe(200);
    const lines = res.text.split('\n');
    expect(lines[0]).toBe('Empleado;Cedula;Sede;Fecha;Tipo;Coordenadas;HorasExtra');
    expect(lines.length).toBe(2); // header + 1 registro
    expect(lines[1]).toContain('102');
  });

  it('TC-019: Rango sin registros devuelve solo el encabezado del CSV', async () => {
    // Arrange: no hay registros en el rango
    prismaMock.timeRecord.findMany.mockResolvedValue([]);

    // Act
    const res = await request(app).get('/api/reports/csv').query({ dateFrom: '2000-01-01', dateTo: '2000-01-02' });

    // Assert
    expect(res.status).toBe(200);
    const lines = res.text.split('\n');
    expect(lines.length).toBe(1);
    expect(lines[0]).toBe('Empleado;Cedula;Sede;Fecha;Tipo;Coordenadas;HorasExtra');
  });

  it('TC-020: Generaci├│n de CSV no dispara notificaciones', async () => {
    // Arrange: un registro cualquiera
    prismaMock.timeRecord.findMany.mockResolvedValue([
      {
        id: 'r1',
        timestamp: new Date('2026-03-10T08:00:00.000Z'),
        recordType: 'entrada',
        coordinates: '6.2,-75.5',
        overtimeMin: 0,
        employee: { name: 'Juan', lastName: 'Perez', cedula: '101' },
        sede: { name: 'Sede A' },
      },
    ]);

    // Act
    const res = await request(app).get('/api/reports/csv');

    // Assert: no se env├¡an notificaciones durante la generaci├│n de reportes CSV
    expect(res.status).toBe(200);
    expect(mockPublish).not.toHaveBeenCalled();
  });
});
