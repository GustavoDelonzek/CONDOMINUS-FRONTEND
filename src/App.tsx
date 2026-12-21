import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AppHeader } from './components/layout/AppHeader';
import { ADMIN_NAV, ADMIN_PAGE_TITLES, SYNDIC_MOBILE_BAR, SYNDIC_NAV, syndicPending } from './components/layout/navigation';
import { DashboardAdminCompany } from './pages/DashboardAdminCompany';
import { Condominiums } from './pages/admin/Condominiums';
import { CondominiumDetail } from './pages/admin/CondominiumDetail';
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
import { usePendingCounts } from './contexts/DashboardSummaryContext';
import { Login } from './pages/auth/Login';
import { SelectCondominium } from './pages/auth/SelectCondominium';
import { RequireAuth, RequireAdminAccess, RequireSyndicAccess } from './routes/guards';
import { useAuth } from './contexts/AuthContext';
import { useCondo } from './contexts/CondoContext';
import { FullScreenLoading } from './components/app/FullScreenLoading';
import { NotFoundPage } from './components/app/NotFoundPage';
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

// Catálogo do design system (#50): só em desenvolvimento. No build de produção `import.meta.env.DEV`
// vira `false`, o Rollup descarta o import e nem a rota nem o chunk existem (cai no "não encontrada").
const DesignSystemCatalog = import.meta.env.DEV
  ? lazy(() => import('./pages/dev/DesignSystemCatalog').then((m) => ({ default: m.DesignSystemCatalog })))
  : null;

function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const activeItem = location.pathname.split('/')[2] || 'dashboard';

  return (
    <AppShell
      items={ADMIN_NAV}
      activeItem={activeItem}
      onNavigate={(id) => navigate(`/admin/${id}`)}
      header={<AppHeader title={ADMIN_PAGE_TITLES[activeItem] ?? 'Página não encontrada'} />}
    >
      <Routes>
        <Route path="dashboard" element={<DashboardAdminCompany />} />
        <Route path="condos" element={<Condominiums />} />
        <Route path="condos/:id" element={<CondominiumDetail />} />
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="*" element={<NotFoundPage homePath="/admin/dashboard" />} />
      </Routes>
    </AppShell>
  );
}

function SyndicLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const activeItem = location.pathname.split('/').pop() || 'dashboard';
  const pendingCounts = usePendingCounts();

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
    <AppShell
      items={SYNDIC_NAV}
      mobileBarIds={SYNDIC_MOBILE_BAR}
      activeItem={activeItem}
      onNavigate={handleNavigate}
      getPending={(id) => syndicPending(id, pendingCounts)}
      header={<SyndicHeader activeItem={activeItem} />}
      banner={<WhatsAppDisconnectedBanner onWhatsAppPage={activeItem === 'whatsapp'} />}
      overlay={<PendingAlerts />}
    >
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
    </AppShell>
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
        {DesignSystemCatalog && (
          <Route
            path="/dev/design-system"
            element={
              <Suspense fallback={<FullScreenLoading />}>
                <DesignSystemCatalog />
              </Suspense>
            }
          />
        )}
        <Route path="/" element={<RootRedirect />} />
        <Route path="*" element={<NotFoundPage homePath="/" fullScreen />} />
      </Routes>
      {/* Toasts de retorno das ações (§9.6): um só para o app inteiro. */}
      <Toaster />
    </>
  );
}

export default App;
