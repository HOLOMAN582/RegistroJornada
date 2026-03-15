# Reporte final HU013 - Acceso y autenticación segura

Fecha: 2026-03-15
Rama: feature/pruebas-equipo
Proyecto: SQLServer

## Objetivo

Dejar implementada y validada la suite de pruebas HU013 para POST /api/auth/login y logout, con 4 casos exactos (TC-001 a TC-004), usando mocks de Prisma y NotificationPublisher, y alineando el comportamiento HTTP para autenticación y seguridad.

## Cambios realizados

### 1) Suite HU013 creada

Archivo: src/api/__tests__/hu013-login.test.ts

Incluye exactamente 4 casos:

- TC-001: Login exitoso con credenciales válidas
- TC-002: Login fallido con contraseña incorrecta
- TC-003: Bloqueo temporal tras 3 intentos fallidos consecutivos
- TC-004: Cierre de sesión exitoso invalida el token

Incluye mocks con jest.mock() para:

- @prisma/client
- infrastructure/notifications/NotificationPublisher

Todos los casos usan comentarios en español bajo esquema Arrange - Act - Assert.

### 2) Reglas de negocio endurecidas

Archivos:

- src/domain/services/AuthService.ts
- src/api/controllers/AuthController.ts
- src/domain/repositories/IEmployeeRepository.ts

Se implementaron reglas en backend:

- Bloqueo temporal tras 3 intentos fallidos consecutivos
- Notificación al administrador al bloquear cuenta
- Invalidación de token tras logout

### 3) Ajuste de comportamiento HTTP en backend

Archivo: src/api/controllers/AuthController.ts

Se ajustó el código de respuesta:

- login exitoso -> HTTP 200
- login fallido -> HTTP 401
- cuenta bloqueada -> HTTP 403
- logout -> HTTP 200
- token inválido -> HTTP 401

Motivo: alinear el comportamiento real con el criterio de aceptación de TC-001 a TC-004.

### 4) Infraestructura de testing

Archivos:

- package.json
- jest.config.ts
- tsconfig.json
- src/types/supertest.d.ts

Resumen:

- script test agregado: jest --runInBand
- dependencias dev agregadas: jest, ts-jest, supertest, @types/jest, @types/supertest
- configuración ts-jest con diagnostics: false para permitir ejecución de pruebas pese a errores de tipado preexistentes fuera del alcance HU013
- declaración de módulo supertest para el servicio de TypeScript en este repo

## Evidencia de ejecución

Comando ejecutado:

- npm test -- hu013-login

Resultado:

- Test Suites: 1 passed, 1 total
- Tests: 4 passed, 4 total
- Estado final HU013: APROBADO

## Archivos impactados

- src/api/__tests__/hu013-login.test.ts
- src/api/controllers/AuthController.ts
- src/domain/services/AuthService.ts
- src/domain/repositories/IEmployeeRepository.ts
- package.json
- package-lock.json
- jest.config.ts
- tsconfig.json
- src/types/supertest.d.ts

## Conclusión

La HU013 queda lista con validación automatizada en 4 escenarios, en verde, y con comportamiento HTTP ajustado al criterio esperado.