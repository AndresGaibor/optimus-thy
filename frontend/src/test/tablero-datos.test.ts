import { describe, expect, it } from 'vitest';
import { ErrorTablero, validarActividad, type ActividadTablero } from '../api/tablero';
import {
  agregarActividad,
  AHORA,
  RELOJ_DEMO,
  universoDe,
  ZONA_DEMO,
} from '../mocks/tablero-universo';
import {
  agruparSemanas,
  formatearPorcentaje,
  formatearPromedio,
  instanteEnZona,
} from '../pages/admin/tablero-datos';
import { etiquetaNominal } from '../pages/admin/etiquetas-nominales';

const suma = (valores: readonly number[]) => valores.reduce((a, b) => a + b, 0);
const normal = universoDe('ok');

describe('fixtures deterministas del tablero', () => {
  it('fija el reloj y la zona institucional', () => {
    expect(RELOJ_DEMO).toBe('2026-12-15T07:32:00Z');
    expect(AHORA).toBe(Date.parse(RELOJ_DEMO));
    expect(ZONA_DEMO).toBe('America/Guayaquil');
  });

  it('cada rango contiene exactamente N días civiles e incluye hoy parcial', () => {
    for (const dias of [7, 30, 90]) {
      const datos = agregarActividad(normal, dias);
      expect(datos.actividad_diaria).toHaveLength(dias);
      expect(datos.actividad_diaria.at(-1)?.fecha).toBe('2026-12-15');
      expect(datos.periodo.hasta).toBe('2026-12-15');
      expect(datos.actividad_diaria.at(-1)?.total).toBeGreaterThan(0);
    }
    expect(agregarActividad(normal, 90).periodo.desde).toBe('2026-09-17');
    expect(agregarActividad(normal, 7).periodo.desde).toBe('2026-12-09');
  });

  it('total, suma diaria y suma por módulo coinciden; el ranking no supera el total', () => {
    for (const dias of [7, 30, 90]) {
      const datos = agregarActividad(normal, dias);
      expect(suma(datos.actividad_diaria.map((f) => f.total))).toBe(datos.total_eventos);
      expect(suma(datos.actividad_modulo.map((f) => f.total))).toBe(datos.total_eventos);
      expect(suma(datos.actividad.map((f) => f.total))).toBeLessThanOrEqual(datos.total_eventos);
      expect(() => validarActividad(datos, dias)).not.toThrow();
    }
  });

  it('7 y 30 días son subconjuntos del rango de 90', () => {
    const noventa = new Map(
      agregarActividad(normal, 90).actividad_diaria.map((f) => [f.fecha, f.total]),
    );
    for (const dias of [7, 30]) {
      for (const fila of agregarActividad(normal, dias).actividad_diaria) {
        expect(noventa.get(fila.fecha)).toBe(fila.total);
      }
    }
  });

  it('trata la medianoche local y excluye los eventos posteriores al reloj', () => {
    const dia = (dias: number, fecha: string) =>
      agregarActividad(normal, dias).actividad_diaria.find((f) => f.fecha === fecha)?.total ?? 0;
    const eventosDel = (fecha: string) =>
      normal
        .filter((e) => new Date(e.t - 5 * 3_600_000).toISOString().slice(0, 10) === fecha)
        .filter((e) => e.t <= AHORA)
        .reduce((s, e) => s + e.n, 0);
    // 04:59:59Z del 9 es 23:59:59 del 8 (fuera de 7 días); 05:00:00Z es 00:00:00 del 9.
    expect(dia(7, '2026-12-09')).toBe(eventosDel('2026-12-09'));
    expect(dia(7, '2026-12-08')).toBe(0);
    expect(dia(30, '2026-12-08')).toBe(eventosDel('2026-12-08'));
    // 02:00Z del 15 es 21:00 del 14.
    expect(dia(7, '2026-12-14')).toBe(eventosDel('2026-12-14'));
    // El evento de las 08:00Z es futuro y nunca se cuenta.
    const futuro = normal.filter((e) => e.t > AHORA).reduce((s, e) => s + e.n, 0);
    expect(futuro).toBeGreaterThan(0);
    expect(agregarActividad(normal, 7).total_eventos).toBe(
      normal
        .filter((e) => e.t >= Date.parse('2026-12-09T05:00:00Z') && e.t <= AHORA)
        .reduce((s, e) => s + e.n, 0),
    );
  });

  it('la última actividad global puede quedar fuera del ranking de diez', () => {
    const datos = agregarActividad(normal, 7);
    expect(datos.total_tipos_evento).toBeGreaterThan(10);
    expect(datos.actividad).toHaveLength(10);
    expect(datos.ultima_actividad).toBe('2026-12-15T07:30:00Z');
    expect(datos.actividad.map((f) => f.accion)).not.toContain('AUTH.PASSWORD_RESET');
  });

  it('el escenario abundante supera 100000 eventos en un día y 12 módulos', () => {
    const datos = agregarActividad(universoDe('abundante'), 7);
    expect(Math.max(...datos.actividad_diaria.map((f) => f.total))).toBeGreaterThanOrEqual(100_000);
    expect(datos.actividad_modulo.length).toBeGreaterThanOrEqual(10);
  });

  it('los códigos desconocidos no se pierden ni colisionan', () => {
    const datos = agregarActividad(universoDe('desconocido'), 7);
    const codigos = datos.actividad.map((f) => f.accion);
    expect(codigos).toContain('NUEVO.EVENTO_ALFA');
    expect(codigos).toContain('OTRO.EVENTO_BETA');
    expect(new Set(codigos).size).toBe(codigos.length);
    expect(etiquetaNominal('NUEVO.EVENTO_ALFA').titulo).toBe('Acción no reconocida');
    expect(etiquetaNominal('NUEVO.EVENTO_ALFA').codigo).toBe('NUEVO.EVENTO_ALFA');
  });
});

describe('validación del contrato de actividad', () => {
  const base = agregarActividad(normal, 7);

  it('rechaza un total que no coincide con la suma diaria', () => {
    const roto: ActividadTablero = { ...base, total_eventos: base.total_eventos + 1 };
    expect(() => validarActividad(roto, 7)).toThrow(ErrorTablero);
  });

  it('rechaza fechas inválidas, repetidas o un rango de otro tamaño', () => {
    const [primera, ...resto] = base.actividad_diaria;
    if (!primera) throw new Error('fixture sin días');
    expect(() =>
      validarActividad(
        { ...base, actividad_diaria: [{ ...primera, fecha: '2026-02-31' }, ...resto] },
        7,
      ),
    ).toThrow(ErrorTablero);
    expect(() =>
      validarActividad({ ...base, actividad_diaria: [primera, primera, ...resto.slice(1)] }, 7),
    ).toThrow(ErrorTablero);
    expect(() => validarActividad(base, 30)).toThrow(ErrorTablero);
  });
});

describe('agrupación semanal y formato', () => {
  it('90 días en semanas calendario con extremos parciales y suma conservada', () => {
    const diaria = agregarActividad(normal, 90).actividad_diaria;
    const semanas = agruparSemanas(diaria);
    expect(suma(semanas.map((s) => s.total))).toBe(suma(diaria.map((f) => f.total)));
    expect(suma(semanas.map((s) => s.dias))).toBe(90);
    // 17 sep 2026 es jueves; 15 dic 2026 es martes.
    expect(semanas[0]).toMatchObject({ desde: '2026-09-17', hasta: '2026-09-20', parcial: true });
    expect(semanas.at(-1)).toMatchObject({
      desde: '2026-12-14',
      hasta: '2026-12-15',
      parcial: true,
    });
    expect(semanas.slice(1, -1).every((s) => s.dias === 7 && !s.parcial)).toBe(true);
  });

  it('formatea porcentajes y promedios con a lo sumo un decimal', () => {
    expect(formatearPorcentaje(1, 3)).toBe('33,3 %');
    expect(formatearPorcentaje(1, 10_000)).toBe('<0,1 %');
    expect(formatearPorcentaje(0, 0)).toBe('0 %');
    expect(formatearPromedio(9.5714)).toBe('9,6');
  });

  it('presenta los instantes en la zona institucional y rechaza valores inválidos', () => {
    expect(instanteEnZona('2026-12-15T07:32:00Z', ZONA_DEMO)).toBe('15 dic, 02:32');
    expect(instanteEnZona('no-es-fecha', ZONA_DEMO)).toBeNull();
    expect(instanteEnZona(null, ZONA_DEMO)).toBeNull();
  });
});
