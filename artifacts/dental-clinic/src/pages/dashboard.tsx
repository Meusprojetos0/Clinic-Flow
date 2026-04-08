import { useGetDashboardSummary, useGetTodayAppointments, useGetRevenueByMonth, useGetAppointmentsByStatus } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Calendar as CalendarIcon, DollarSign, AlertCircle, Clock } from "lucide-react";
import { formatCurrency, formatTime, getStatusColor, getStatusLabel } from "@/lib/formatters";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, Legend } from "recharts";
import { Badge } from "@/components/ui/badge";

const STATUS_COLORS: Record<string, string> = {
  scheduled: "#3b82f6", // blue
  confirmed: "#6366f1", // indigo
  in_progress: "#f59e0b", // amber
  completed: "#22c55e", // green
  cancelled: "#ef4444", // red
};

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary();
  const { data: todayAppointments, isLoading: isLoadingToday } = useGetTodayAppointments();
  const { data: revenueByMonth, isLoading: isLoadingRevenue } = useGetRevenueByMonth();
  const { data: statusBreakdown, isLoading: isLoadingStatus } = useGetAppointmentsByStatus();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Resumo</h1>
        <p className="text-muted-foreground">Visão geral do seu consultório hoje.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total de Pacientes</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{isLoadingSummary ? "-" : summary?.totalPatients}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Consultas Hoje</CardTitle>
            <CalendarIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{isLoadingSummary ? "-" : summary?.totalAppointmentsToday}</div>
            <p className="text-xs text-muted-foreground">
              {isLoadingSummary ? "-" : summary?.totalAppointmentsThisMonth} este mês
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Receita do Mês</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{isLoadingSummary ? "-" : formatCurrency(summary?.revenueThisMonth)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pagamentos Pendentes</CardTitle>
            <AlertCircle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{isLoadingSummary ? "-" : summary?.pendingPayments}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Receita por Mês</CardTitle>
          </CardHeader>
          <CardContent className="pl-2">
            {isLoadingRevenue ? (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">Carregando...</div>
            ) : revenueByMonth && revenueByMonth.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={revenueByMonth}>
                  <XAxis dataKey="month" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="#888888"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) => `R$${value}`}
                  />
                  <Tooltip 
                    formatter={(value: number) => [formatCurrency(value), "Receita"]}
                    labelStyle={{ color: 'black' }}
                  />
                  <Bar dataKey="revenue" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">Sem dados suficientes</div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Consultas de Hoje</CardTitle>
            <CardDescription>
              {todayAppointments?.length || 0} consultas agendadas
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingToday ? (
               <div className="text-center text-muted-foreground py-8">Carregando...</div>
            ) : todayAppointments && todayAppointments.length > 0 ? (
              <div className="space-y-8 max-h-[300px] overflow-y-auto pr-2">
                {todayAppointments.map((appointment) => (
                  <div key={appointment.id} className="flex items-center">
                    <div className="w-16 text-center mr-4">
                      <div className="text-sm font-bold">{formatTime(appointment.startTime)}</div>
                      <div className="text-xs text-muted-foreground">{formatTime(appointment.endTime)}</div>
                    </div>
                    <div className="space-y-1 flex-1">
                      <p className="text-sm font-medium leading-none">{appointment.patientName}</p>
                      <p className="text-sm text-muted-foreground">
                        {appointment.procedureName} com {appointment.professionalName}
                      </p>
                    </div>
                    <div className="ml-auto font-medium">
                      <Badge variant="outline" className={getStatusColor(appointment.status)}>
                        {getStatusLabel(appointment.status)}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center h-[300px]">
                <Clock className="h-8 w-8 text-muted-foreground mb-4" />
                <p className="text-muted-foreground text-sm">Nenhuma consulta para hoje.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="col-span-full lg:col-span-3">
          <CardHeader>
            <CardTitle>Status de Agendamentos</CardTitle>
            <CardDescription>Distribuição dos agendamentos por status</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingStatus ? (
              <div className="h-[250px] flex items-center justify-center text-muted-foreground">Carregando...</div>
            ) : statusBreakdown && statusBreakdown.length > 0 ? (
              <div className="h-[250px] w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusBreakdown.map(s => ({ ...s, name: getStatusLabel(s.status) }))}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="count"
                    >
                      {statusBreakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry.status] || "#999"} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[250px] flex items-center justify-center text-muted-foreground">Sem dados suficientes</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
