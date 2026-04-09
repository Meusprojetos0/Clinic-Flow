import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLayout } from "@/components/layout/AppLayout";
import NotFound from "@/pages/not-found";
import { useRealtimeAppointments } from "@/hooks/use-realtime-appointments";

import Dashboard from "@/pages/dashboard";
import Appointments from "@/pages/appointments";
import Patients from "@/pages/patients";
import Professionals from "@/pages/professionals";
import Procedures from "@/pages/procedures";
import Financial from "@/pages/financial";
import Settings from "@/pages/settings";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function RealtimeProvider() {
  useRealtimeAppointments();
  return null;
}

function Router() {
  return (
    <AppLayout>
      <RealtimeProvider />
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/agendamentos" component={Appointments} />
        <Route path="/pacientes" component={Patients} />
        <Route path="/profissionais" component={Professionals} />
        <Route path="/procedimentos" component={Procedures} />
        <Route path="/financeiro" component={Financial} />
        <Route path="/configuracoes" component={Settings} />
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
