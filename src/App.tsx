import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { SolicitudPage } from './pages/hu03-solicitudes/SolicitudPage';
import { ScoringPage } from './pages/hu04-scoring/ScoringPage';
import { CreditosPage } from './pages/hu06-creditos/CreditosPage';
import { DesembolsosPage } from './pages/hu07-desembolsos/DesembolsosPage';
import { CobranzaPage } from './pages/hu08-cobranza/CobranzaPage';
import { InversionistasPage } from './pages/hu09-inversionistas/InversionistasPage';
import { FraudePage } from './pages/hu10-fraude/FraudePage';
import { EducacionPage } from './pages/hu11-educacion/EducacionPage';
import { AuditoriaPage } from './pages/hu12-auditoria/AuditoriaPage';
import { SimuladorPage } from './pages/hu02-simuladores/SimuladorPage';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="login-container">
        <div className="card">Verificando sesión...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="solicitud" element={<SolicitudPage />} />
            <Route path="scoring" element={<ScoringPage />} />
            <Route path="creditos" element={<CreditosPage />} />
            <Route path="desembolsos" element={<DesembolsosPage />} />
            <Route path="cobranza" element={<CobranzaPage />} />
            <Route path="inversionistas" element={<InversionistasPage />} />
            <Route path="fraude" element={<FraudePage />} />
            <Route path="educacion" element={<EducacionPage />} />
            <Route path="auditoria" element={<AuditoriaPage />} />
            <Route path="simulador" element={<SimuladorPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
