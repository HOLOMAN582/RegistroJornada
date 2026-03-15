
export interface Segmento {
  tipo: 'ordinaria' | 'extra' | 'nocturna' | 'festiva';
  horas: number;
  recargo: number;
}

export interface ResultadoCalculo {
  horasOrdinarias: number;
  horasExtra: number;
  horasNocturnas: number;
  horasFestivas: number;
  recargoTotal: number;
  segmentos: Segmento[];
}

export class TimeCalculationService {
  /**
   * Calcula las horas trabajadas y extras basado en entrada, salida y si es festivo.
   * @param entrada Hora de entrada en formato 'HH:MM'
   * @param salida Hora de salida en formato 'HH:MM'
   * @param esFestivo Si el día es festivo
   * @returns ResultadoCalculo con horas y recargos
   */
  calcular(entrada: string, salida: string, esFestivo: boolean): ResultadoCalculo {
    const entradaDate = this.parseTime(entrada);
    const salidaDate = this.parseTime(salida);

    if (salidaDate <= entradaDate) {
      // Asumir que cruza medianoche
      salidaDate.setDate(salidaDate.getDate() + 1);
    }

    const minutosTotales = (salidaDate.getTime() - entradaDate.getTime()) / (1000 * 60);

    if (esFestivo) {
      const horasFestivas = minutosTotales / 60;
      return {
        horasOrdinarias: 0,
        horasExtra: 0,
        horasNocturnas: 0,
        horasFestivas: horasFestivas,
        recargoTotal: 75,
        segmentos: [{
          tipo: 'festiva',
          horas: horasFestivas,
          recargo: 75
        }]
      };
    }

    // No festivo
    const segmentos: Segmento[] = [];
    let minutosOrdinarios = 0;
    let minutosExtra = 0;
    let minutosNocturnos = 0;
    const horasFestivas = 0;

    // Franjas horarias
    const diurnaInicio = this.parseTime('06:00');
    const diurnaFin = this.parseTime('21:00');
    const nocturnaInicio = this.parseTime('21:00');
    const nocturnaFin = this.parseTime('06:00');
    nocturnaFin.setDate(nocturnaFin.getDate() + 1);

    // Calcular minutos en cada franja
    let current = new Date(entradaDate);
    while (current < salidaDate) {
      const next = new Date(current);
      next.setMinutes(next.getMinutes() + 1);

      const isDiurna = current >= diurnaInicio && current < diurnaFin;
      const isNocturna = !isDiurna;

      if (isNocturna) {
        minutosNocturnos += 1;
      } else {
        // Diurna
        if (minutosOrdinarios < 480) { // 8 horas
          minutosOrdinarios += 1;
        } else {
          minutosExtra += 1;
        }
      }

      current = next;
    }

    const horasOrdinarias = minutosOrdinarios / 60;
    const horasExtra = minutosExtra / 60;
    const horasNocturnas = minutosNocturnos / 60;

    if (horasOrdinarias > 0) {
      segmentos.push({
        tipo: 'ordinaria',
        horas: horasOrdinarias,
        recargo: 0
      });
    }
    if (horasExtra > 0) {
      segmentos.push({
        tipo: 'extra',
        horas: horasExtra,
        recargo: 25
      });
    }
    if (horasNocturnas > 0) {
      segmentos.push({
        tipo: 'nocturna',
        horas: horasNocturnas,
        recargo: 35
      });
    }

    const recargoTotal = horasFestivas > 0 ? 75 : horasNocturnas > 0 ? 35 : horasExtra > 0 ? 25 : 0;

    return {
      horasOrdinarias,
      horasExtra,
      horasNocturnas,
      horasFestivas: 0,
      recargoTotal,
      segmentos
    };
  }

  private parseTime(time: string): Date {
    const [hours, minutes] = time.split(':').map(Number);
    const date = new Date();
    date.setHours(hours, minutes, 0, 0);
    return date;
  }
}