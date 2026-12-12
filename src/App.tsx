import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { OfflineAuthProvider } from "@/contexts/OfflineAuthContext";
import { useOfflineAuth } from "@/contexts/OfflineAuthContext";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import { DeviceAccessGate } from '@/components/auth/DeviceAccessGate';
import { AutomaticDeviceBackup } from '@/components/sync/AutomaticDeviceBackup';
import FeatureGuard from "@/components/auth/FeatureGuard";
import AppLayout from "@/components/layout/AppLayout";
import Login from "@/pages/Login";
import TeamAccess from "@/pages/TeamAccess";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import Signup from "@/pages/Signup";
import SharedRental from '@/pages/SharedRental';
import Dashboard from "@/pages/Dashboard";
import Landing from "@/pages/Landing";
import FeaturesPage from "@/pages/FeaturesPage";
import SectorsPage from "@/pages/SectorsPage";
import Guide from './pages/Guide';
import CreateInvoice from "@/pages/CreateInvoice";
import EditInvoice from "@/pages/EditInvoice";
import History from "@/pages/History";
import Templates from "@/pages/Templates";
import Settings from "@/pages/Settings";
import Clients from "@/pages/Clients";
import Subscriptions from "@/pages/Subscriptions";
import Boutique from "@/pages/Boutique";
import Stock from "@/pages/Stock";
import Contracts from "@/pages/Contracts";
import SignContract from "@/pages/SignContract";
import Debts from "@/pages/Debts";
import Expenses from "@/pages/Expenses";
import Transfer from './pages/Transfer';
import SupplierSpace from './pages/SupplierSpace';
import SupplierJoin from './pages/SupplierJoin';
import AdminConsole from '@/pages/AdminConsole';
import ContractTemplates from "@/pages/ContractTemplates";
import Trash from "@/pages/Trash";
import NotFound from "@/pages/NotFound";
import Rentals from "@/pages/Rentals";
import TenantPortal from "@/pages/TenantPortal";
import MyRent from "@/pages/MyRent";
import Reports from "@/pages/Reports";
import Team from "@/pages/Team";
import AcceptInvitation from "@/pages/AcceptInvitation";
import PayPage from "@/pages/PayPage";
import DownloadRedirect from "@/pages/DownloadRedirect";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { SyncPromptDialog } from "@/components/sync/SyncPromptDialog";
import { AutomaticDownloads } from '@/components/sync/AutomaticDownloads';
import { PendingSharesDialog } from "@/components/sync/PendingSharesDialog";

// School pages
import SchoolDashboard from "@/pages/school/SchoolDashboard";
import ClassesManager from "@/pages/school/ClassesManager";
import SubjectsManager from "@/pages/school/SubjectsManager";
import TeachersManager from "@/pages/school/TeachersManager";
import GradesManager from "@/pages/school/GradesManager";
import SchoolFeesManager from "@/pages/school/SchoolFeesManager";
import StudentsManager from "@/pages/school/StudentsManager";
import EnrollmentFormConfig from "@/pages/school/EnrollmentFormConfig";
import PublicEnrollmentForm from "@/pages/school/PublicEnrollmentForm";
import AnnouncementsManager from "@/pages/school/AnnouncementsManager";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 60 * 5,
      networkMode: 'offlineFirst',
    },
    mutations: {
      networkMode: 'offlineFirst',
    },
  },
});

function ProtectedPage({ children, feature }: { children: React.ReactNode; feature?: string }) {
  return (
    <ProtectedRoute>
      <AppLayout>
        {feature ? <FeatureGuard feature={feature}>{children}</FeatureGuard> : children}
      </AppLayout>
    </ProtectedRoute>
  );
}

import Listings from './pages/Listings';
import ListingDetail from './pages/ListingDetail';
import MyFeatures from './pages/MyFeatures';
import ReminderPayments from './pages/ReminderPayments';
import Feedback from './pages/Feedback';
import Referral from './pages/Referral';
import ForProfession from './pages/ForProfession';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import { homeForModes } from '@/config/usageModes';

function HomeRoute() {
  // Show landing page for non-authenticated visitors, dashboard for users
  const { user, loading } = useOfflineAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!user) return <Landing />;
  return <Navigate to={homeForModes(JSON.parse(localStorage.getItem(`usage-modes:${user.id}`) || 'null'))} replace />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <OfflineAuthProvider>
        <DeviceAccessGate>
        <AutomaticDeviceBackup />
        <AutomaticDownloads />
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/welcome" element={<Landing />} />
              <Route path="/fonctionnalites" element={<FeaturesPage />} />
              <Route path="/secteurs" element={<SectorsPage />} />
              <Route path="/guide" element={<Guide />} />
              <Route path="/login" element={<Login />} />
              <Route path="/acces" element={<TeamAccess />} />
              <Route path="/mot-de-passe-oublie" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/location-partagee/:token" element={<SharedRental />} />
              <Route path="/accept-invitation" element={<AcceptInvitation />} />
              <Route path="/sign-contract/:contractId" element={<SignContract />} />
              <Route path="/:slug/inscription" element={<PublicEnrollmentForm />} />
              <Route path="/boutique" element={<Boutique />} />
              <Route path="/logements" element={<Listings />} />
              <Route path="/pour/:metier" element={<ForProfession />} />
              <Route path="/confidentialite" element={<Privacy />} />
              <Route path="/conditions" element={<Terms />} />
              <Route path="/parrainage" element={<ProtectedPage><Referral /></ProtectedPage>} />
              <Route path="/logements/:id" element={<ListingDetail />} />
              <Route path="/suggestions" element={<ProtectedPage><Feedback /></ProtectedPage>} />
              <Route path="/paiements-rappels" element={<ProtectedPage><ReminderPayments /></ProtectedPage>} />
              <Route path="/mes-fonctionnalites" element={<ProtectedPage><MyFeatures /></ProtectedPage>} />
              <Route path="/loyer/:token" element={<TenantPortal />} />
              <Route path="/pay/:token" element={<PayPage />} />
              <Route path="/d/:token" element={<DownloadRedirect />} />

              <Route path="/" element={<HomeRoute />} />
              <Route path="/dashboard" element={<ProtectedPage><Dashboard /></ProtectedPage>} />
              <Route path="/create" element={<ProtectedPage feature="invoices"><CreateInvoice /></ProtectedPage>} />
              <Route path="/edit/:id" element={<ProtectedPage feature="invoices"><EditInvoice /></ProtectedPage>} />
              <Route path="/history" element={<ProtectedPage feature="invoices"><History /></ProtectedPage>} />
              <Route path="/clients" element={<ProtectedPage feature="clients"><Clients /></ProtectedPage>} />
              <Route path="/subscriptions" element={<ProtectedPage feature="subscriptions"><Subscriptions /></ProtectedPage>} />
              <Route path="/stock" element={<ProtectedPage feature="stock"><Stock /></ProtectedPage>} />
              <Route path="/contracts" element={<ProtectedPage feature="contracts"><Contracts /></ProtectedPage>} />
              <Route path="/contract-templates" element={<ProtectedPage feature="contracts"><ContractTemplates /></ProtectedPage>} />
              <Route path="/transfert" element={<ProtectedPage><Transfer /></ProtectedPage>} />
              <Route path="/fournisseur" element={<ProtectedPage><SupplierSpace /></ProtectedPage>} />
              <Route path="/fournisseur/rejoindre" element={<SupplierJoin />} />
              <Route path="/admin" element={<ProtectedPage><AdminConsole /></ProtectedPage>} />
              <Route path="/expenses" element={<ProtectedPage><Expenses /></ProtectedPage>} />
              <Route path="/debts" element={<ProtectedPage feature="debts"><Debts /></ProtectedPage>} />
              <Route path="/reports" element={<ProtectedPage feature="reports"><Reports /></ProtectedPage>} />
              <Route path="/templates" element={<ProtectedPage feature="templates"><Templates /></ProtectedPage>} />
              <Route path="/settings" element={<ProtectedPage feature="settings"><Settings /></ProtectedPage>} />
              <Route path="/team" element={<ProtectedPage><Team /></ProtectedPage>} />
              <Route path="/rentals" element={<ProtectedPage><Rentals /></ProtectedPage>} />
              <Route path="/mon-loyer" element={<ProtectedPage><MyRent /></ProtectedPage>} />
              <Route path="/trash" element={<ProtectedPage><Trash /></ProtectedPage>} />

              {/* School-specific routes */}
              <Route path="/school" element={<ProtectedPage><SchoolDashboard /></ProtectedPage>} />
              <Route path="/school/classes" element={<ProtectedPage><ClassesManager /></ProtectedPage>} />
              <Route path="/school/subjects" element={<ProtectedPage><SubjectsManager /></ProtectedPage>} />
              <Route path="/school/teachers" element={<ProtectedPage><TeachersManager /></ProtectedPage>} />
              <Route path="/school/grades" element={<ProtectedPage><GradesManager /></ProtectedPage>} />
              <Route path="/school/fees" element={<ProtectedPage><SchoolFeesManager /></ProtectedPage>} />
              <Route path="/school/announcements" element={<ProtectedPage><AnnouncementsManager /></ProtectedPage>} />
              <Route path="/school/students" element={<ProtectedPage><StudentsManager /></ProtectedPage>} />
              <Route path="/school/enrollment" element={<ProtectedPage><EnrollmentFormConfig /></ProtectedPage>} />

              <Route path="*" element={<NotFound />} />
            </Routes>
            <InstallPrompt />
            <SyncPromptDialog />
            <PendingSharesDialog />
          </BrowserRouter>
        </TooltipProvider>
        </DeviceAccessGate>
      </OfflineAuthProvider>
    </QueryClientProvider>
  );
}

export default App;
