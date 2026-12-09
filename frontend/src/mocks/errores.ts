import { http, HttpResponse } from 'msw';
import { erroresDemo } from './investigador';

/** Handlers de errores de investigación: listado paginado y distribuciones completas. */
export function crearHandlersErrores(
  api: { errores: RegExp; agregados: RegExp },
  demorar: () => Promise<void>,
) {
  const filtrados = (request: Request) => {
    const parametros = new URL(request.url).searchParams;
    const tipo = parametros.get('tipo') ?? 'todos';
    const modelo = parametros.get('modelo');
    const desde = parametros.get('desde');
    const hasta = parametros.get('hasta');
    return erroresDemo.items.filter((item) => {
      const fecha = item.creado_en.slice(0, 10);
      return (
        (tipo === 'todos' || item.tipo === tipo) &&
        (!modelo || item.modelo.id === modelo) &&
        (!desde || fecha >= desde) &&
        (!hasta || fecha <= hasta)
      );
    });
  };

  return [
    http.get(api.errores, async ({ request }) => {
      await demorar();
      const items = filtrados(request);
      return HttpResponse.json({
        total: items.length,
        falsos_positivos: items.filter((item) => item.tipo === 'falso_positivo').length,
        falsos_negativos: items.filter((item) => item.tipo === 'falso_negativo').length,
        items,
      });
    }),
    http.get(api.agregados, async ({ request }) => {
      await demorar();
      const items = filtrados(request);
      const porModelo = new Map<
        string,
        {
          id: string;
          nombre: string;
          version: string;
          total: number;
          falsos_positivos: number;
          falsos_negativos: number;
        }
      >();
      const porPeriodo = new Map<
        string,
        { periodo: string; total: number; falsos_positivos: number; falsos_negativos: number }
      >();
      for (const item of items) {
        const grupo = porModelo.get(item.modelo.id) ?? {
          id: item.modelo.id,
          nombre: item.modelo.nombre,
          version: item.modelo.version,
          total: 0,
          falsos_positivos: 0,
          falsos_negativos: 0,
        };
        grupo.total += 1;
        if (item.tipo === 'falso_positivo') grupo.falsos_positivos += 1;
        else grupo.falsos_negativos += 1;
        porModelo.set(item.modelo.id, grupo);

        const periodo = item.creado_en.slice(0, 7);
        const mes = porPeriodo.get(periodo) ?? {
          periodo,
          total: 0,
          falsos_positivos: 0,
          falsos_negativos: 0,
        };
        mes.total += 1;
        if (item.tipo === 'falso_positivo') mes.falsos_positivos += 1;
        else mes.falsos_negativos += 1;
        porPeriodo.set(periodo, mes);
      }
      return HttpResponse.json({
        total: items.length,
        falsos_positivos: items.filter((item) => item.tipo === 'falso_positivo').length,
        falsos_negativos: items.filter((item) => item.tipo === 'falso_negativo').length,
        por_modelo: [...porModelo.values()],
        por_periodo: [...porPeriodo.values()].sort((a, b) => a.periodo.localeCompare(b.periodo)),
      });
    }),
  ];
}
