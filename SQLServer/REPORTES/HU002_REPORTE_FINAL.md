# Reporte final HU002 - Registro de entradas y salidas

Fecha: 2026-03-13
Rama: feature/pruebas-equipo
Proyecto: SQLServer

## Objetivo

Dejar implementada y validada la suite de pruebas HU002 para POST /api/records con 4 casos exactos (TC-005 a TC-008), con mocks de Prisma y NotificationPublisher, y alinear el comportamiento HTTP para salida.

## Cambios realizados

### 1) Suite HU002 creada

Archivo: src/api/__tests__/hu002-records.test.ts

Incluye exactamente 4 casos:

- TC-005: Registro de entrada exitoso
- TC-006: Rechazo de entrada duplicada
- TC-007: Registro de salida exitoso con calculo de horas
- TC-008: Notificacion al administrador por marcacion fuera de horario

Incluye mocks con jest.mock() para:

- infrastructure/prisma/client
- infrastructure/notifications/NotificationPublisher

Todos los casos usan comentarios en espanol bajo esquema Arrange - Act - Assert.

### 2) Reglas de negocio endurecidas

Archivos:

- src/domain/services/TimeRecordService.ts
- src/domain/repositories/ITimeRecordRepository.ts
- src/infrastructure/repositories/PrismaTimeRecordRepository.ts

Se implementaron dos reglas en backend:

- Validacion real de entrada duplicada: si el ultimo registro del empleado es una entrada activa, se rechaza una nueva entrada con mensaje de negocio.
- Notificacion al administrador solo para marcaciones fuera de horario.

Ventana fuera de horario aplicada:

- Antes de las 06:00
- Desde las 20:00 en adelante

### 3) Ajuste de comportamiento HTTP en backend

Archivo: src/api/controllers/TimeRecordController.ts

Se ajusto el codigo de respuesta:

- entrada -> HTTP 201
- salida -> HTTP 200

Motivo: alinear el comportamiento real con el criterio de aceptacion de TC-007.

### 4) Infraestructura de testing

Archivos:

- package.json
- jest.config.ts
- tsconfig.json
- src/types/supertest.d.ts

Resumen:

- script test agregado: jest --runInBand
- dependencias dev agregadas: jest, ts-jest, supertest, @types/jest, @types/supertest
- configuracion ts-jest con diagnostics: false para permitir ejecucion de pruebas pese a errores de tipado preexistentes fuera del alcance HU002
- declaracion de modulo supertest para el servicio de TypeScript en este repo

## Evidencia de ejecucion

Comando ejecutado:

- npm test -- hu002-records

Resultado:

- Test Suites: 1 passed, 1 total
- Tests: 4 passed, 4 total
- Estado final HU002: APROBADO

## Archivos impactados

- src/api/__tests__/hu002-records.test.ts
- src/api/controllers/TimeRecordController.ts
- src/domain/services/TimeRecordService.ts
- src/domain/repositories/ITimeRecordRepository.ts
- src/infrastructure/repositories/PrismaTimeRecordRepository.ts
- package.json
- package-lock.json
- jest.config.ts
- tsconfig.json
- src/types/supertest.d.ts

## Conclusion

La HU002 queda lista con validacion automatizada en 4 escenarios, en verde, y con comportamiento HTTP de salida ajustado al criterio esperado.

