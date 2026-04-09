import { useGetDashboardSummary, useGetTodayAppointments, useGetRevenueByMonth, useGetAppointmentsByStatus, useListAppointments } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Calendar as CalendarIcon, DollarSign, AlertCircle, Clock, Stethoscope, ArrowRight, TrendingUp } from "lucide-react";
import { formatCurrency, formatTime, getStatusColor, getStatusLabel, getStatusBorderColor } from "@/lib/formatters";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary();
  const { data: todayAppointments, isLoading: isLoadingToday } = useGetTodayAppointments();
  const { data: revenueByMonth, isLoading: isLoadingRevenue } = useGetRevenueByMonth();
  const { data: statusBreakdown } = useGetAppointmentsByStatus();
  const { data: allAppointments } = useListAppointments({});

  // Compute popular procedures from all appointments
  const popularProcedures = (() => {
    if (!allAppointments) return [];
    const counts: Record<string, { name: string; count: number }> = {};
    for (const apt of allAppointments) {
      if (!apt.procedureName) continue;
      if (!counts[apt.procedureName]) counts[apt.procedureName] = { name: apt.procedureName, count: 0 };
      counts[apt.procedureName].count++;
    }
    return Object.values(counts).sort((a, b) => b.count - a.count).slice(0, 5);
  })();

  // Upcoming appointments (today's not yet started or scheduled)
  const upcomingAppointments = (() => {
    if (!todayAppointments) return [];
    const now = new Date();
    const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    return todayAppointments
      .filter(a => a.status !== "cancelled" && a.status !== "completed" && a.startTime >= currentHHMM)
      .slice(0, 5);
  })();

  const STATUS_COLORS: Record<string, string> = {
    scheduled: "#3b82f6",
    confirmed: "#6366f1",
    in_progress: "#f59e0b",
    completed: "#22c55e",
    cancelled: "#9ca3af",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Visão Geral</h1>
        <p className="text-muted-foreground">Acompanhe o desempenho do consultório hoje.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-blue-500">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Agendamentos Hoje</CardTitle>
            <CalendarIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : (
              <>
                <div className="text-3xl font-bold">{summary?.totalAppointmentsToday ?? 0}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {(summary?.totalAppointmentsThisMonth ?? 0)} este mês
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-emerald-500">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total de Pacientes</CardTitle>
            <Users className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : (
              <>
                <div className="text-3xl font-bold">{summary?.totalPatients ?? 0}</div>
                <p className="text-xs text-muted-foreground mt-1">pacientes cadastrados</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-violet-500">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Profissionais</CardTitle>
            <Stethoscope className="h-4 w-4 text-violet-500" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : (
              <>
                <div className="text-3xl font-bold">{summary?.totalProfessionals ?? 0}</div>
                <p className="text-xs text-muted-foreground mt-1">disponíveis</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Receita do Mês</CardTitle>
            <DollarSign className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : (
              <>
                <div className="text-2xl font-bold">{formatCurrency(summary?.revenueThisMonth)}</div>
                <p className="text-xs text-red-500 font-medium mt-1">
                  {formatCurrency(summary?.pendingPayments)} a receber
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Revenue Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Receita por Mês
          </CardTitle>
          <CardDescription>Receita recebida ao longo do ano</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingRevenue ? (
            <div className="h-[220px] flex items-center justify-center">
              <Skeleton className="h-full w-full" />
            </div>
          ) : revenueByMonth && revenueByMonth.some(m => m.revenue > 0) ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={revenueByMonth} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <XAxis
                  dataKey="month"
                  stroke="#888888"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#888888"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `R$${v}`}
                  width={60}
                />
                <Tooltip
                  formatter={(value: number) => [formatCurrency(value), "Receita"]}
                  contentStyle={{ borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 12 }}
                />
                <Bar dataKey="revenue" fill="#2C2C2C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-muted-foreground text-sm">
              Sem dados de receita ainda
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bottom two-column: Próximos + Populares */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Próximos Agendamentos */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Próximos Agendamentos</CardTitle>
              <Link href="/agendamentos" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors">
                Ver todos <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoadingToday ? (
              Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))
            ) : upcomingAppointments.length > 0 ? (
              upcomingAppointments.map((apt) => (
                <div
                  key={apt.id}
                  className={`flex items-center gap-3 p-3 rounded-lg border-l-4 bg-muted/30 ${getStatusBorderColor(apt.status)}`}
                >
                  <div className="text-center min-w-[44px]">
                    <div className="text-sm font-bold leading-none">{formatTime(apt.startTime)}</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">{formatTime(apt.endTime)}</div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{apt.patientName}</p>
                    <p className="text-xs text-muted-foreground truncate">{apt.procedureName} · {apt.professionalName}</p>
                  </div>
                  <Badge variant="outline" className={`text-[10px] shrink-0 ${getStatusColor(apt.status)}`}>
                    {getStatusLabel(apt.status)}
                  </Badge>
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Clock className="h-8 w-8 text-muted-foreground mb-2 opacity-40" />
                <p className="text-sm text-muted-foreground">Nenhum agendamento pendente para hoje.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Procedimentos Populares + Status Breakdown */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Procedimentos Mais Realizados</CardTitle>
            </CardHeader>
            <CardContent>
              {popularProcedures.length > 0 ? (
                <div className="space-y-2">
                  {popularProcedures.map((proc, index) => (
                    <div key={proc.name} className="flex items-center gap-3">
                      <span className="text-xs font-bold text-muted-foreground w-4">{index + 1}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium truncate">{proc.name}</span>
                          <span className="text-xs font-semibold text-muted-foreground shrink-0">{proc.count}x</span>
                        </div>
                        <div className="mt-1 bg-muted rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-foreground h-full rounded-full transition-all"
                            style={{ width: `${Math.round((proc.count / (popularProcedures[0]?.count || 1)) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">Sem dados disponíveis</p>
              )}
            </CardContent>
          </Card>

          {/* Status Breakdown */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Status dos Agendamentos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {(statusBreakdown ?? []).filter(s => s.count > 0).map((s) => (
                  <div key={s.status} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: { scheduled: "#3b82f6", confirmed: "#6366f1", in_progress: "#f59e0b", completed: "#22c55e", cancelled: "#9ca3af" }[s.status] ?? "#999" }}
                      />
                      <span className="text-sm">{getStatusLabel(s.status)}</span>
                    </div>
                    <span className="text-sm font-bold">{s.count}</span>
                  </div>
                ))}
                {!(statusBreakdown ?? []).some(s => s.count > 0) && (
                  <p className="text-sm text-muted-foreground text-center py-2">Sem agendamentos</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
