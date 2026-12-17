import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { LoadingScreen } from './components/LoadingScreen';
import { AppShell } from './layout/AppShell';
import { LoginPage } from './pages/LoginPage';
import { RecuperacionPage } from './pages/RecuperacionPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RootRedirect, RoleRoute, SesionRoute } from './session/RoleRoute';
import { CambioPasswordObligatorioPage } from './pages/CambioPasswordObligatorioPage';

/** Las páginas de rol se cargan al entrar; el login no arrastra analítica ni ECharts. */
const TableroPage = lazy(() =>
  import('./pages/admin/TableroPage').then((modulo) => ({ default: modulo.TableroPage })),
);
const UsuariosPage = lazy(() =>
  import('./pages/admin/UsuariosPage').then((modulo) => ({ default: modulo.UsuariosPage })),
);
const InstitucionesPage = lazy(() =>
  import('./pages/admin/InstitucionesPage').then((modulo) => ({
    default: modulo.InstitucionesPage,
  })),
);
const RolesPage = lazy(() =>
  import('./pages/admin/RolesPage').then((modulo) => ({ default: modulo.RolesPage })),
);
const ModelosPage = lazy(() =>
  import('./pages/admin/ModelosPage').then((modulo) => ({ default: modulo.ModelosPage })),
);
const CorreoPage = lazy(() =>
  import('./pages/admin/CorreoPage').then((modulo) => ({ default: modulo.CorreoPage })),
);
const AuditoriaPage = lazy(() =>
  import('./pages/admin/AuditoriaPage').then((modulo) => ({ default: modulo.AuditoriaPage })),
);
const ErroresAppPage = lazy(() =>
  import('./pages/admin/ErroresAppPage').then((modulo) => ({ default: modulo.ErroresAppPage })),
);
const PacientesPage = lazy(() =>
  import('./pages/medico/PacientesPage').then((modulo) => ({ default: modulo.PacientesPage })),
);
const ResultadosPage = lazy(() =>
  import('./pages/medico/ResultadosPage').then((modulo) => ({ default: modulo.ResultadosPage })),
);
const CasoPage = lazy(() =>
  import('./pages/medico/CasoPage').then((modulo) => ({ default: modulo.CasoPage })),
);
const HistorialInferenciasPage = lazy(() =>
  import('./pages/medico/HistorialInferenciasPage').then((modulo) => ({
    default: modulo.HistorialInferenciasPage,
  })),
);
const InferenciaPacientePage = lazy(() =>
  import('./pages/medico/InferenciaPacientePage').then((modulo) => ({
    default: modulo.InferenciaPacientePage,
  })),
);
const ExplicacionModeloPage = lazy(() =>
  import('./pages/medico/ExplicacionModeloPage').then((modulo) => ({
    default: modulo.ExplicacionModeloPage,
  })),
);
const CohortesPage = lazy(() =>
  import('./pages/investigador/CohortesPage').then((modulo) => ({ default: modulo.CohortesPage })),
);
const AuditoriaPrediccionesPage = lazy(() =>
  import('./pages/investigador/AuditoriaPrediccionesPage').then((modulo) => ({
    default: modulo.AuditoriaPrediccionesPage,
  })),
);
const DatasetsPage = lazy(() =>
  import('./pages/investigador/DatasetsPage').then((modulo) => ({ default: modulo.DatasetsPage })),
);
const MetricasPage = lazy(() =>
  import('./pages/investigador/MetricasPage').then((modulo) => ({ default: modulo.MetricasPage })),
);
const ErroresPage = lazy(() =>
  import('./pages/investigador/ErroresPage').then((modulo) => ({ default: modulo.ErroresPage })),
);
const PerfilPage = lazy(() =>
  import('./pages/PerfilPage').then((modulo) => ({ default: modulo.PerfilPage })),
);

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingScreen mensaje="Cargando la aplicación…" />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/login/recuperar" element={<RecuperacionPage />} />
        <Route path="/restablecer/:token" element={<RecuperacionPage />} />
        <Route
          path="/cambiar-password"
          element={
            <SesionRoute>
              <CambioPasswordObligatorioPage />
            </SesionRoute>
          }
        />

        <Route
          path="/medico"
          element={
            <RoleRoute role="medico">
              <AppShell />
            </RoleRoute>
          }
        >
          <Route index element={<PacientesPage />} />
          <Route path="pacientes" element={<PacientesPage />} />
          <Route path="resultados" element={<ResultadosPage />} />
          <Route path="casos/:casoId" element={<CasoPage />} />
          <Route path="historial" element={<Navigate to="/medico/resultados" replace />} />
          {/* Desactivada: el médico no compara modelos. La página sigue en pages/medico/ComparacionResultadosPage. */}
          <Route path="modelo" element={<ExplicacionModeloPage />} />
          <Route path="casos/:casoId/historial" element={<HistorialInferenciasPage />} />
          <Route path="pacientes/:id/inferencia" element={<InferenciaPacientePage />} />
          <Route path="inferencia" element={<InferenciaPacientePage />} />
        </Route>

        <Route
          path="/investigador"
          element={
            <RoleRoute role="investigador">
              <AppShell />
            </RoleRoute>
          }
        >
          <Route index element={<CohortesPage />} />
          <Route path="predicciones" element={<AuditoriaPrediccionesPage />} />
          <Route path="datasets" element={<DatasetsPage />} />
          <Route path="metricas" element={<MetricasPage />} />
          <Route path="errores" element={<ErroresPage />} />
          <Route path="cohortes" element={<CohortesPage />} />
          <Route path="exportaciones" element={<PlaceholderPage titulo="Exportaciones" />} />
        </Route>

        <Route
          path="/administrador"
          element={
            <RoleRoute role="administrador">
              <AppShell />
            </RoleRoute>
          }
        >
          <Route index element={<Navigate to="/administrador/tablero" replace />} />
          <Route path="tablero" element={<TableroPage />} />
          <Route path="usuarios" element={<UsuariosPage />} />
          <Route path="instituciones" element={<InstitucionesPage />} />
          <Route path="roles" element={<RolesPage />} />
          <Route path="modelos" element={<ModelosPage />} />
          <Route path="correo" element={<CorreoPage />} />
          <Route path="auditoria" element={<AuditoriaPage />} />
          <Route path="errores" element={<ErroresAppPage />} />
        </Route>
        <Route
          path="/perfil"
          element={
            <SesionRoute>
              <AppShell />
            </SesionRoute>
          }
        >
          <Route index element={<PerfilPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
