import request from 'supertest';
import app from '../server';
import { PrismaClient } from '@prisma/client';
import { NotificationPublisher } from '../../infrastructure/notifications/NotificationPublisher';

jest.mock('@prisma/client');
jest.mock('../../infrastructure/notifications/NotificationPublisher');

const prisma = new PrismaClient();
const mockedNotificationPublisher = NotificationPublisher as jest.Mocked<typeof NotificationPublisher>;

describe('HU013 - Acceso y autenticación segura', () => {
  // TC-001: Login exitoso con credenciales válidas
  it('TC-001: Login exitoso con credenciales válidas', async () => {
    // Arrange: Usuario registrado y sistema disponible
    prisma.user.findUnique.mockResolvedValue({      
      id: 1,
      email: 'admin@empresa.com',
      password: '$2b$10$hashedAdmin1234!', // hash bcrypt simulado
      blocked: false,
      loginAttempts: 0,
    });
    // Act: Solicitud de login
    const response = await request(app)
      .post('/api/auth/login')
      .send({ correo: 'admin@empresa.com', contraseña: 'Admin1234!' });
    // Assert: Respuesta 200 y token JWT válido
    expect(response.status).toBe(200);
    expect(response.body.token).toBeDefined();
    // (Opcional: validar formato JWT)
  });

  // TC-002: Login fallido con contraseña incorrecta
  it('TC-002: Login fallido con contraseña incorrecta', async () => {
    // Arrange: Usuario registrado y contraseña hash bcrypt
    prisma.user.findUnique.mockResolvedValue({
      id: 1,
      email: 'admin@empresa.com',
      password: '$2b$10$hashedAdmin1234!',
      blocked: false,
      loginAttempts: 0,
    });
    // Act: Solicitud de login con contraseña incorrecta
    const response = await request(app)
      .post('/api/auth/login')
      .send({ correo: 'admin@empresa.com', contraseña: 'contraseñaWRONG' });
    // Assert: Respuesta 401 y mensaje de error
    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Credenciales inválidas');
  });

  // TC-003: Bloqueo temporal tras 3 intentos fallidos consecutivos
  it('TC-003: Bloqueo temporal tras 3 intentos fallidos consecutivos', async () => {
    // Arrange: Usuario registrado, contador de intentos en 0
    prisma.user.findUnique.mockResolvedValue({
      id: 1,
      email: 'admin@empresa.com',
      password: '$2b$10$hashedAdmin1234!',
      blocked: false,
      loginAttempts: 0,
    });
    // Act: 3 intentos fallidos
    for (let i = 0; i < 3; i++) {
      await request(app)
        .post('/api/auth/login')
        .send({ correo: 'admin@empresa.com', contraseña: 'contraseñaWRONG' });
    }
    // Simular bloqueo
    prisma.user.findUnique.mockResolvedValue({
      id: 1,
      email: 'admin@empresa.com',
      password: '$2b$10$hashedAdmin1234!',
      blocked: true,
      loginAttempts: 3,
    });
    // Act: Cuarto intento
    const response = await request(app)
      .post('/api/auth/login')
      .send({ correo: 'admin@empresa.com', contraseña: 'contraseñaWRONG' });
    // Assert: Respuesta 403 y mensaje de bloqueo
    expect(response.status).toBe(403);
    expect(response.body.message).toBe('Cuenta bloqueada temporalmente');
    // Verificar notificación al administrador
    expect(mockedNotificationPublisher.notify).toHaveBeenCalled();
  });

  // TC-004: Cierre de sesión exitoso invalida el token
  it('TC-004: Cierre de sesión exitoso invalida el token', async () => {
    // Arrange: Usuario autenticado con token JWT válido
    const token = 'jwt.valido.simulado';
    // Act: Logout
    await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    // Act: Reutilizar token en endpoint protegido
    const response = await request(app)
      .get('/api/records')
      .set('Authorization', `Bearer ${token}`);
    // Assert: Respuesta 401, sesión finalizada
    expect(response.status).toBe(401);
    expect(response.body.message).toBeDefined();
  });
});
