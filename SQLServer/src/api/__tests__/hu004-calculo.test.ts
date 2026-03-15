
import { TimeCalculationService, ResultadoCalculo } from '../../domain/services/TimeCalculationService';

describe('HU004 - Calcular Horas Trabajadas y Extras', () => {
  let service: TimeCalculationService;

  beforeEach(() => {
    service = new TimeCalculationService();
  });

  it('TC-013 — Cálculo correcto de horas ordinarias diurnas (8h)', () => {
    // Arrange: Configurar datos de entrada para jornada diurna de 8 horas
    const entrada = '08:00';
    const salida = '16:00';
    const esFestivo = false;

    // Act: Invocar el método calcular
    const resultado: ResultadoCalculo = service.calcular(entrada, salida, esFestivo);

    // Assert: Verificar que se calculen 8 horas ordinarias sin recargo
    expect(resultado.horasOrdinarias).toBe(8);
    expect(resultado.horasExtra).toBe(0);
    expect(resultado.horasNocturnas).toBe(0);
    expect(resultado.recargoTotal).toBe(0);
  });

  it('TC-014 — Cálculo correcto de horas nocturnas (recargo 35%)', () => {
    // Arrange: Configurar datos para jornada nocturna de 4 horas
    const entrada = '21:00';
    const salida = '01:00';
    const esFestivo = false;

    // Act: Invocar el método calcular
    const resultado: ResultadoCalculo = service.calcular(entrada, salida, esFestivo);

    // Assert: Verificar que se clasifiquen como nocturnas con recargo 35%
    expect(resultado.horasNocturnas).toBe(4);
    expect(resultado.recargoTotal).toBe(35);
    expect(resultado.segmentos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tipo: 'nocturna',
          horas: 4,
          recargo: 35
        })
      ])
    );
  });

  it('TC-015 — Cálculo de horas extras diurnas (recargo 25%)', () => {
    // Arrange: Configurar datos para jornada de 10 horas diurnas
    const entrada = '07:00';
    const salida = '17:00';
    const esFestivo = false;

    // Act: Invocar el método calcular
    const resultado: ResultadoCalculo = service.calcular(entrada, salida, esFestivo);

    // Assert: Verificar 8 horas ordinarias y 2 horas extra con recargo 25%
    expect(resultado.horasOrdinarias).toBe(8);
    expect(resultado.horasExtra).toBe(2);
    expect(resultado.recargoTotal).toBe(25);
  });

  it('TC-016 — Cálculo de horas en día festivo (recargo 75%)', () => {
    // Arrange: Configurar datos para jornada en día festivo
    const entrada = '08:00';
    const salida = '14:00';
    const esFestivo = true;

    // Act: Invocar el método calcular
    const resultado: ResultadoCalculo = service.calcular(entrada, salida, esFestivo);

    // Assert: Verificar 6 horas festivas con recargo 75%
    expect(resultado.horasFestivas).toBe(6);
    expect(resultado.recargoTotal).toBe(75);
    expect(resultado.segmentos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tipo: 'festiva',
          horas: 6,
          recargo: 75
        })
      ])
    );
  });
});