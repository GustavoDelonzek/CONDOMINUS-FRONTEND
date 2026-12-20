import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { DashboardAdminCompany } from './pages/DashboardAdminCompany';
import { Condominiums } from './pages/admin/Condominiums';
import { CondominiumDetail } from './pages/admin/CondominiumDetail';
import { SyndicSidebar } from './components/layout/SyndicSidebar';
import { SyndicHeader } from './components/layout/SyndicHeader';
import { SyndicDashboard } from './pages/SyndicDashboard';
import { Residents } from './pages/syndic/Residents';
import { Blocks } from './pages/syndic/Blocks';
import { CommonAreas } from './pages/syndic/CommonAreas';
import { Units } from './pages/syndic/Units';
import { TicketsInbox } from './pages/syndic/TicketsInbox';
import { Reservations } from './pages/syndic/Reservations';
import { Announcements } from './pages/syndic/Announcements';
import { WhatsApp } from './pages/syndic/WhatsApp';
import { WhatsAppDisconnectedBanner } from './components/layout/WhatsAppDisconnectedBanner';
import { PendingAlerts } from './components/layout/PendingAlerts';
import { WhatsAppConnectionProvider } from './contexts/WhatsAppConnectionProvider';
import { DashboardSummaryProvider } from './contexts/DashboardSummaryProvider';
import { Login } from './pages/auth/Login';
import { SelectCondominium } from './pages/auth/SelectCondominium';
import { RequireAuth, RequireAdminAccess, RequireSyndicAccess } from './routes/guards';
import { useAuth } from './contexts/AuthContext';
import { useCondo } from './contexts/CondoContext';
import { FullScreenLoading } from './components/ui/FullScreenLoading';
import { NotFoundPage } from './components/ui/NotFoundPage';
import { ErrorState } from './components/ui/ErrorState';
import { PageContainer } from './components/ui/PageContainer';
import { PageHeader } from './components/ui/PageHeader';
import { Spinner } from './components/ui/Spinner';
import { Toaster } from './components/ui/Toaster';
import { destinationForRole, hasAdminAccess } from './lib/roles';

function ReportsLoadFailed() {
  return (
    <PageContainer width="reading">
      <PageHeader title="Relatório de ocorrências" />
      <ErrorState
        message="Não foi possível abrir o relatório. Verifique a conexão e tente de novo."
        onRetry={() => window.location.reload()}
      />
    </PageContainer>
  );
}

// Loaded on open: it brings Recharts, kept out of the main bundle (FRONT #11).
const Reports = lazy(() =>
  import('./pages/syndic/Reports')
    .then((m) => ({ default: m.Reports }))
    .catch(() => ({ default: ReportsLoadFailed }))
);

function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();
  const activeItem = location.pathname.split('/')[2] || 'dashboard';

  const handleNavigate = (id: string) => {
    if (id === 'dashboard') navigate('/admin/dashboard');
    if (id === 'condos') navigate('/admin/condos');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const adminPageTitles: Record<string, string> = {
    dashboard: 'Painel',
    condos: 'Condomínios',
  };
  // One h1 per page: the detail and not-found pages render their own h1.
  const adminTitleIsHeading = /^\/admin\/(dashboard|condos)?\/?$/.test(location.pathname);

  return (
    <div className="flex min-h-screen bg-background font-sans">
      <Sidebar activeItem={activeItem} onNavigate={handleNavigate} />
      <main className="flex-1 flex flex-col overflow-hidden">
        <Header
          title={adminPageTitles[activeItem] ?? 'Painel'}
          titleIsHeading={adminTitleIsHeading}
          onLogout={handleLogout}
        />
        <div className="flex-1 overflow-y-auto">
          <Routes>
            <Route path="dashboard" element={<DashboardAdminCompany />} />
            <Route path="condos" element={<Condominiums />} />
            <Route path="condos/:id" element={<CondominiumDetail />} />
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="*" element={<NotFoundPage homePath="/admin/dashboard" />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

function SyndicLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const activeItem = location.pathname.split('/').pop() || 'dashboard';

  const handleNavigate = (id: string, query?: string) => {
    if (id === 'dashboard') navigate('/syndic/dashboard');
    if (id === 'residents') navigate('/syndic/residents');
    if (id === 'blocks') navigate('/syndic/blocks');
    if (id === 'common-areas') navigate('/syndic/common-areas');
    if (id === 'units') navigate('/syndic/units');
    // A pending badge opens the inbox on "Sem resposta" (FRONT #30).
    if (id === 'tickets') navigate(query ? `/syndic/tickets?${query}` : '/syndic/tickets');
    if (id === 'reservations') navigate('/syndic/reservations');
    if (id === 'announcements') navigate('/syndic/announcements');
    if (id === 'whatsapp') navigate('/syndic/whatsapp');
    if (id === 'reports') navigate('/syndic/reports');
  };

  return (
    <div className="flex flex-col md:flex-row h-screen overflow-hidden bg-background font-sans print:block print:h-auto print:overflow-visible print:bg-white">
      <SyndicSidebar activeItem={activeItem} onNavigate={handleNavigate} />
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden pb-16 md:pb-0 print:block print:overflow-visible print:pb-0">
        <SyndicHeader activeItem={activeItem} />
        <WhatsAppDisconnectedBanner onWhatsAppPage={activeItem === 'whatsapp'} />
        <div className="flex-1 min-h-0 overflow-y-auto print:overflow-visible">
          <Routes>
            <Route path="dashboard" element={<SyndicDashboard />} />
            <Route path="residents" element={<Residents />} />
            <Route path="blocks" element={<Blocks />} />
            <Route path="common-areas" element={<CommonAreas />} />
            <Route path="units" element={<Units />} />
            <Route path="tickets" element={<TicketsInbox />} />
            <Route path="reservations" element={<Reservations />} />
            <Route path="announcements" element={<Announcements />} />
            <Route path="whatsapp" element={<WhatsApp />} />
            <Route
              path="reports"
              element={
                <Suspense
                  fallback={
                    <PageContainer width="reading">
                      <div className="flex justify-center py-16">
                        <Spinner size="lg" label="Carregando relatório..." />
                      </div>
                    </PageContainer>
                  }
                >
                  <Reports />
                </Suspense>
              }
            />
            <Route index element={<Navigate to="/syndic/dashboard" replace />} />
            <Route path="*" element={<NotFoundPage homePath="/syndic/dashboard" />} />
          </Routes>
        </div>
      </main>
      <PendingAlerts />
    </div>
  );
}

function RootRedirect() {
  const { isAuthenticated, isLoading, user, memberships } = useAuth();
  const { activeCondoId, activeMembership } = useCondo();

  if (isLoading) {
    return <FullScreenLoading />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const hasSyndicMembership = memberships.some((m) => m.role === 'syndic');
  if (hasAdminAccess(user) && !hasSyndicMembership) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  if (!activeCondoId) {
    return <Navigate to="/select-condominium" replace />;
  }
  return <Navigate to={activeMembership ? destinationForRole(activeMembership.role) : '/select-condominium'} replace />;
}

function App() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/select-condominium"
          element={
            <RequireAuth>
              <SelectCondominium />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/*"
          element={
            <RequireAdminAccess>
              <AdminLayout />
            </RequireAdminAccess>
          }
        />
        <Route
          path="/syndic/*"
          element={
            <RequireSyndicAccess>
              <WhatsAppConnectionProvider>
                <DashboardSummaryProvider>
                  <SyndicLayout />
                </DashboardSummaryProvider>
              </WhatsAppConnectionProvider>
            </RequireSyndicAccess>
          }
        />
        <Route path="/" element={<RootRedirect />} />
        <Route path="*" element={<NotFoundPage homePath="/" fullScreen />} />
      </Routes>
      {/* Toasts de retorno das ações (§9.6): um só para o app inteiro. */}
      <Toaster />
    </>
  );
}

export default App;
