import { lazy, Suspense, useState } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { AppHeader } from "./components/layout/AppHeader";
import {
  ADMIN_NAV,
  ADMIN_PAGE_TITLES,
  SYNDIC_MOBILE_BAR,
  SYNDIC_NAV,
  syndicPending,
} from "./components/layout/navigation";
import { DashboardAdminCompany } from "./pages/DashboardAdminCompany";
import { Condominiums } from "./pages/admin/Condominiums";
import { CondominiumDetail } from "./pages/admin/CondominiumDetail";
import { SyndicHeader } from "./components/layout/SyndicHeader";
import { SyndicDashboard } from "./pages/SyndicDashboard";
import { Residents } from "./pages/syndic/Residents";
import { CommonAreas } from "./pages/syndic/CommonAreas";
import { UnitsAndBlocks } from "./pages/syndic/UnitsAndBlocks";
import { TicketsInbox } from "./pages/syndic/TicketsInbox";
import { Reservations } from "./pages/syndic/Reservations";
import { Announcements } from "./pages/syndic/Announcements";
import { WhatsApp } from "./pages/syndic/WhatsApp";
import { SyndicSidebarFooter } from "./components/layout/SyndicSidebarFooter";
import { SidebarWhatsAppStatus } from "./components/layout/SidebarWhatsAppStatus";
import { CondoSwitcher } from "./components/layout/CondoSwitcher";
import {
  isWhatsAppDropped,
  useWhatsAppConnection,
} from "./contexts/WhatsAppConnectionContext";
import { PendingAlerts } from "./components/layout/PendingAlerts";
import { GlobalSearchProvider } from "./components/search/GlobalSearchProvider";
import { SidebarSearchButton } from "./components/search/GlobalSearchButton";
import { WhatsAppConnectionProvider } from "./contexts/WhatsAppConnectionProvider";
import { DashboardSummaryProvider } from "./contexts/DashboardSummaryProvider";
import {
  useDashboardSummary,
  usePendingCounts,
} from "./contexts/DashboardSummaryContext";
import { Login } from "./pages/auth/Login";
import { SelectCondominium } from "./pages/auth/SelectCondominium";
import {
  RequireAuth,
  RequireAdminAccess,
  RequireSyndicAccess,
} from "./routes/guards";
import { useAuth } from "./contexts/AuthContext";
import { useCondo } from "./contexts/CondoContext";
import { FullScreenLoading } from "./components/app/FullScreenLoading";
import { NotFoundPage } from "./components/app/NotFoundPage";
import { ErrorState } from "./components/ui/ErrorState";
import { PageContainer } from "./components/ui/PageContainer";
import { PageHeader } from "./components/ui/PageHeader";
import { Spinner } from "./components/ui/Spinner";
import { Toaster } from "./components/ui/Toaster";
import { TooltipProvider } from "./components/ui/Tooltip";
import { destinationForRole, hasAdminAccess } from "./lib/roles";
import { remountNonce } from "./lib/remountLink";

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
  import("./pages/syndic/Reports")
    .then((m) => ({ default: m.Reports }))
    .catch(() => ({ default: ReportsLoadFailed })),
);

// Catálogo do design system (#50): só em desenvolvimento. No build de produção `import.meta.env.DEV`
// vira `false`, o Rollup descarta o import e nem a rota nem o chunk existem (cai no "não encontrada").
const DesignSystemCatalog = import.meta.env.DEV
  ? lazy(() =>
      import("./pages/dev/DesignSystemCatalog").then((m) => ({
        default: m.DesignSystemCatalog,
      })),
    )
  : null;

function AdminLayout() {
  const location = useLocation();
  const activeItem = location.pathname.split("/")[2] || "dashboard";

  return (
    <AppShell
      sections={ADMIN_NAV}
      activeItem={activeItem}
      header={
        <AppHeader
          title={ADMIN_PAGE_TITLES[activeItem] ?? "Página não encontrada"}
        />
      }
    >
      <Routes>
        <Route path="dashboard" element={<DashboardAdminCompany />} />
        <Route path="condos" element={<Condominiums />} />
        <Route path="condos/:id" element={<CondominiumDetail />} />
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route
          path="*"
          element={<NotFoundPage homePath="/admin/dashboard" />}
        />
      </Routes>
    </AppShell>
  );
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

function SyndicLayout() {
  const location = useLocation();
  // The page is the segment after /syndic (/syndic/units-blocks?tab=blocks → units-blocks).
  const activeItem = location.pathname.split("/")[2] || "dashboard";
  const pendingCounts = usePendingCounts();
  const { summary } = useDashboardSummary();
  const { whatsapp } = useWhatsAppConnection();
  const size = summary?.condominium;
  const condoDetail = size
    ? `${plural(size.units, "unidade", "unidades")} · ${plural(size.blocks, "bloco", "blocos")}`
    : undefined;
  const onWhatsAppPage = activeItem === "whatsapp";

  // A result of the global search (FRONT #62) or a notification of the bell (FRONT #58) opens its
  // page again even when it is the page on screen: the pages read ?busca= and ?id= once, so they
  // remount. Whatever was typed on that page (a reply not sent) is lost, as on any other navigation.
  const linkNonce = remountNonce(location.state);
  const [seenNonce, setSeenNonce] = useState(linkNonce);
  const [pageKey, setPageKey] = useState(0);
  if (linkNonce !== undefined && linkNonce !== seenNonce) {
    setSeenNonce(linkNonce);
    setPageKey((key) => key + 1);
  }

  return (
    <GlobalSearchProvider>
      <AppShell
        sections={SYNDIC_NAV}
        mobileBarIds={SYNDIC_MOBILE_BAR}
        activeItem={activeItem}
        getPending={(id) => syndicPending(id, pendingCounts)}
        renderTop={(collapsed) => (
          <CondoSwitcher
            variant="sidebar"
            collapsed={collapsed}
            detail={condoDetail}
          />
        )}
        renderSearch={(collapsed) => (
          <SidebarSearchButton collapsed={collapsed} />
        )}
        renderFooter={(collapsed) => (
          <SyndicSidebarFooter
            collapsed={collapsed}
            onWhatsAppPage={onWhatsAppPage}
          />
        )}
        renderMoreExtra={(close) => (
          <SidebarWhatsAppStatus active={onWhatsAppPage} onNavigate={close} />
        )}
        moreAlert={isWhatsAppDropped(whatsapp) ? "WhatsApp desconectado" : null}
        header={<SyndicHeader activeItem={activeItem} />}
        overlay={<PendingAlerts />}
      >
        <Routes>
          <Route path="dashboard" element={<SyndicDashboard />} />
          <Route path="residents" element={<Residents key={pageKey} />} />
          <Route
            path="units-blocks"
            element={<UnitsAndBlocks key={pageKey} />}
          />
          {/* Old addresses (bookmarks, links): the tab of the merged page (FRONT #60). */}
          <Route
            path="blocks"
            element={<Navigate to="/syndic/units-blocks?tab=blocks" replace />}
          />
          <Route
            path="units"
            element={<Navigate to="/syndic/units-blocks?tab=units" replace />}
          />
          <Route path="common-areas" element={<CommonAreas />} />
          <Route path="tickets" element={<TicketsInbox key={pageKey} />} />
          <Route path="reservations" element={<Reservations key={pageKey} />} />
          <Route
            path="announcements"
            element={<Announcements key={pageKey} />}
          />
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
          <Route
            path="*"
            element={<NotFoundPage homePath="/syndic/dashboard" />}
          />
        </Routes>
      </AppShell>
    </GlobalSearchProvider>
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

  const hasSyndicMembership = memberships.some((m) => m.role === "syndic");
  if (hasAdminAccess(user) && !hasSyndicMembership) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  if (!activeCondoId) {
    return <Navigate to="/select-condominium" replace />;
  }
  return (
    <Navigate
      to={
        activeMembership
          ? destinationForRole(activeMembership.role)
          : "/select-condominium"
      }
      replace
    />
  );
}

function App() {
  return (
    <TooltipProvider>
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
    </TooltipProvider>
  );
}

export default App;
