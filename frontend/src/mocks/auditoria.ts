/** Fixtures sintéticas de la bitácora para MSW y Storybook. */

export const eventosOk = {
  total: 2,
  items: [
    {
      id: 12,
      ocurrido_en: '2026-06-10T14:32:00Z',
      usuario_id: 'u-ana',
      accion: 'AUTH.SESSION_START',
      entidad: 'USER',
      entidad_id: 'u-ana',
      entidad_etiqueta: 'ana@hospital.ec',
      direccion_ip: '190.15.20.30',
      user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      detalles: { role_code: 'admin' },
    },
    {
      id: 11,
      ocurrido_en: '2026-06-10T14:30:00Z',
      usuario_id: 'u-luis',
      accion: 'INFERENCE.INFERENCE_READ',
      entidad: 'INFERENCE',
      entidad_id: '11111111-2222-3333-4444-555555555555',
      entidad_etiqueta: 'PAC-000123 · CAS-2026-0042',
      direccion_ip: '190.15.20.30',
      user_agent: 'Mozilla/5.0 (X11; Linux x86_64)',
      detalles: {
        model_name: 'optimus-thy',
        model_version: '1.2.0',
        resource_count: 2,
      },
    },
  ],
};

export const eventosVacios = { total: 0, items: [] };
