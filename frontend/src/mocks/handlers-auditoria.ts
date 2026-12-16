import { http, HttpResponse } from 'msw';
import { cambioFichaDemo, eventosConCambio, eventosOk, eventosVacios } from './auditoria';
import type { EscenarioApi } from './handlers';
import { crearHandlersObservabilidad } from './handlers-observabilidad';

type RespuestaError = (escenario: EscenarioApi, detalleSinPermiso: string) => Response | null;

const API = {
  auditoria: /\/(?:api\/)?auditoria(?:\?.*)?$/,
  exportar: /(?:api\/)?auditoria\/exportar(?:\?.*)?$/,
  cambio: /\/auditoria\/\d+\/cambio(?:\?.*)?$/,
};

/** Bitácora, cambio de ficha y exportación CSV de la demo local. */
export function crearHandlersAuditoria(
  escenario: EscenarioApi,
  demorar: () => Promise<void>,
  respuestaError: RespuestaError,
) {
  return [
    http.get(API.auditoria, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (escenario === 'vacio') return HttpResponse.json(eventosVacios);
      if (escenario === 'cambio') return HttpResponse.json(eventosConCambio);

      const parametros = new URL(request.url).searchParams;
      const usuario = parametros.get('usuario');
      const accion = parametros.get('accion');
      const recurso = parametros.get('recurso');
      const desde = parametros.get('desde');
      const hasta = parametros.get('hasta');
      const limite = Math.min(Number(parametros.get('limite') ?? 50) || 50, 100);
      const desplazamiento = Math.max(Number(parametros.get('desplazamiento') ?? 0) || 0, 0);

      const filtrados = eventosOk.items.filter((evento) => {
        const fecha = evento.ocurrido_en.slice(0, 10);
        return (
          (!usuario || evento.usuario_id === usuario) &&
          (!accion || evento.accion.startsWith(accion)) &&
          (!recurso || evento.entidad === recurso) &&
          (!desde || fecha >= desde) &&
          (!hasta || fecha <= hasta)
        );
      });
      return HttpResponse.json({
        total: filtrados.length,
        items: filtrados.slice(desplazamiento, desplazamiento + limite),
      });
    }),
    http.get(API.exportar, async () => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const filas = eventosOk.items
        .map((evento) =>
          [
            evento.id,
            evento.ocurrido_en,
            evento.usuario_id ?? '',
            evento.accion,
            evento.entidad,
            evento.entidad_etiqueta ?? '',
          ].join(','),
        )
        .join('\n');
      return new HttpResponse(
        `id,ocurrido_en,usuario_id,accion,entidad,entidad_etiqueta\n${filas}\n`,
        {
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="bitacora-demo.csv"',
          },
        },
      );
    }),
    http.get(API.cambio, async () => {
      await demorar();
      return HttpResponse.json(cambioFichaDemo);
    }),
    ...crearHandlersObservabilidad(escenario, demorar, respuestaError),
  ];
}
