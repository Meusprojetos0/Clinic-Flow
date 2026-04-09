import { useState, useEffect } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  useListAppointments,
  useCreateAppointment,
  useUpdateAppointmentStatus,
  useDeleteAppointment,
  useListProfessionals,
  useListPatients,
  useListProcedures,
  useGetAvailableSlots,
  getListAppointmentsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetTodayAppointmentsQueryKey,
  UpdateAppointmentStatusBodyStatus
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { CalendarIcon, Plus, Trash2, CheckCircle2, XCircle, Clock, ChevronRight, Activity } from "lucide-react";
import { useLocation } from "wouter";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { formatTime, getStatusColor, getStatusLabel, getStatusBorderColor, getStatusRowBg } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const formSchema = z.object({
  professionalId: z.coerce.number().min(1, "Profissional é obrigatório"),
  patientId: z.coerce.number().min(1, "Paciente é obrigatório"),
  procedureId: z.coerce.number().min(1, "Procedimento é obrigatório"),
  date: z.date({ required_error: "Data é obrigatória" }),
  startTime: z.string().min(1, "Horário é obrigatório"),
  notes: z.string().optional(),
});

const STATUS_ACTIONS: { value: UpdateAppointmentStatusBodyStatus; label: string; color: string }[] = [
  { value: "confirmed", label: "Confirmar", color: "text-indigo-600" },
  { value: "in_progress", label: "Em atendimento", color: "text-amber-600" },
  { value: "completed", label: "Finalizar", color: "text-green-600" },
  { value: "cancelled", label: "Cancelar", color: "text-red-500" },
];

export default function Appointments() {
  const queryClient = useQueryClient();
  const [location] = useLocation();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedProfessional, setSelectedProfessional] = useState<string>("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // Open dialog if navigated with ?new=1
  useEffect(() => {
    if (location.includes("?new=1") || location.includes("&new=1")) {
      setIsCreateOpen(true);
    }
  }, [location]);

  const { data: professionals } = useListProfessionals();
  const { data: procedures } = useListProcedures();
  const { data: patients } = useListPatients();

  const dateStr = format(selectedDate, "yyyy-MM-dd");
  const professionalIdFilter = selectedProfessional === "all" ? undefined : parseInt(selectedProfessional);

  const { data: appointments, isLoading } = useListAppointments({
    date: dateStr,
    professionalId: professionalIdFilter,
  });

  const statusMutation = useUpdateAppointmentStatus();
  const deleteMutation = useDeleteAppointment();
  const createMutation = useCreateAppointment();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      date: new Date(),
      notes: "",
      startTime: "",
    },
  });

  const watchProfessional = form.watch("professionalId");
  const watchDate = form.watch("date");
  const watchProcedure = form.watch("procedureId");

  const { data: availableSlots, isLoading: isLoadingSlots } = useGetAvailableSlots(
    {
      professionalId: watchProfessional,
      date: watchDate ? format(watchDate, "yyyy-MM-dd") : "",
      procedureId: watchProcedure,
    },
    {
      query: {
        enabled: !!watchProfessional && !!watchDate && !!watchProcedure,
        queryKey: ["available-slots", watchProfessional, watchDate ? format(watchDate, "yyyy-MM-dd") : "", watchProcedure],
      }
    }
  );

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetTodayAppointmentsQueryKey() });
  };

  const handleUpdateStatus = (id: number, status: UpdateAppointmentStatusBodyStatus) => {
    statusMutation.mutate(
      { id, data: { status } },
      {
        onSuccess: () => {
          invalidateAll();
          toast.success(`Status atualizado para: ${getStatusLabel(status)}`);
        },
        onError: () => toast.error("Erro ao atualizar status"),
      }
    );
  };

  const handleDelete = (id: number, patientName: string | null) => {
    if (!confirm(`Excluir o agendamento de ${patientName ?? "paciente"}?`)) return;
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          invalidateAll();
          toast.success("Agendamento excluído");
        },
        onError: () => toast.error("Erro ao excluir agendamento"),
      }
    );
  };

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const data = {
      ...values,
      date: format(values.date, "yyyy-MM-dd"),
    };

    createMutation.mutate(
      { data },
      {
        onSuccess: (newApt) => {
          invalidateAll();
          const patient = patients?.find(p => p.id === newApt.patientId);
          const dateFormatted = format(new Date(newApt.date + "T00:00:00"), "dd/MM/yyyy");
          toast.success(
            `Confirmação via WhatsApp: Olá ${patient?.fullName ?? ""}, seu horário foi agendado para ${dateFormatted} às ${formatTime(newApt.startTime)}.`,
            { duration: 7000 }
          );
          setIsCreateOpen(false);
          form.reset({ date: new Date(), notes: "", startTime: "" });
        },
        onError: (e: unknown) => {
          const msg = (e as { message?: string })?.message;
          toast.error(msg?.includes("409") ? "Horário não disponível — escolha outro" : "Erro ao criar agendamento");
        },
      }
    );
  };

  const dateTitle = format(selectedDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Agenda</h1>
          <p className="text-muted-foreground">Gerencie consultas e horários.</p>
        </div>
        <Button onClick={() => setIsCreateOpen(true)} data-testid="button-new-appointment">
          <Plus className="mr-2 h-4 w-4" /> Novo Agendamento
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-6 items-start">
        {/* Left: Calendar + Filter */}
        <div className="w-full md:w-auto space-y-4 shrink-0">
          <div className="bg-card border rounded-xl shadow-sm p-2">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={(date) => date && setSelectedDate(date)}
              className="rounded-md mx-auto"
              locale={ptBR}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1">Profissional</label>
            <Select value={selectedProfessional} onValueChange={setSelectedProfessional}>
              <SelectTrigger className="bg-card">
                <SelectValue placeholder="Todos os profissionais" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os profissionais</SelectItem>
                {professionals?.map(p => (
                  <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Right: Appointment list */}
        <div className="flex-1 min-w-0">
          {/* Header bar */}
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-semibold text-base capitalize">{dateTitle}</h3>
              <p className="text-xs text-muted-foreground">
                {appointments?.length ?? 0} {appointments?.length === 1 ? "consulta" : "consultas"}
              </p>
            </div>
          </div>

          {/* Table-style header */}
          {!isLoading && appointments && appointments.length > 0 && (
            <div className="hidden sm:grid grid-cols-[72px_1fr_160px_130px_110px_80px] gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b mb-1">
              <span>Hora</span>
              <span>Paciente</span>
              <span>Profissional</span>
              <span>Procedimento</span>
              <span>Status</span>
              <span className="text-right">Ações</span>
            </div>
          )}

          <div className="space-y-1">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))
            ) : appointments?.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center bg-card border rounded-xl">
                <CalendarIcon className="h-10 w-10 text-muted-foreground mb-3 opacity-40" />
                <p className="font-medium text-muted-foreground">Nenhum agendamento para este dia.</p>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => setIsCreateOpen(true)}>
                  <Plus className="h-3.5 w-3.5 mr-1.5" /> Criar agendamento
                </Button>
              </div>
            ) : (
              appointments?.map(apt => (
                <div
                  key={apt.id}
                  className={cn(
                    "group border-l-4 rounded-r-lg border rounded-lg",
                    "grid grid-cols-1 sm:grid-cols-[72px_1fr_160px_130px_110px_80px] gap-x-2 gap-y-1 px-4 py-3",
                    "transition-colors duration-100",
                    getStatusBorderColor(apt.status),
                    getStatusRowBg(apt.status)
                  )}
                >
                  {/* Time */}
                  <div className="flex sm:flex-col items-center sm:items-start gap-2 sm:gap-0">
                    <span className="font-bold text-sm leading-none">{formatTime(apt.startTime)}</span>
                    <span className="text-[11px] text-muted-foreground">{formatTime(apt.endTime)}</span>
                  </div>

                  {/* Patient */}
                  <div className="flex flex-col justify-center">
                    <span className="font-semibold text-sm leading-tight">{apt.patientName}</span>
                    {apt.notes && (
                      <span className="text-[11px] text-muted-foreground mt-0.5 truncate max-w-[200px]">{apt.notes}</span>
                    )}
                  </div>

                  {/* Professional */}
                  <div className="hidden sm:flex items-center">
                    <span className="text-sm text-muted-foreground truncate">{apt.professionalName}</span>
                  </div>

                  {/* Procedure */}
                  <div className="hidden sm:flex items-center">
                    <span className="text-sm truncate">{apt.procedureName}</span>
                  </div>

                  {/* Status badge */}
                  <div className="flex items-center">
                    <Badge variant="outline" className={cn("text-[11px] font-medium px-2 py-0.5", getStatusColor(apt.status))}>
                      {getStatusLabel(apt.status)}
                    </Badge>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7" data-testid={`button-status-${apt.id}`}>
                          <Activity className="h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <div className="px-2 py-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                          Alterar status
                        </div>
                        <DropdownMenuSeparator />
                        {STATUS_ACTIONS.map(action => (
                          <DropdownMenuItem
                            key={action.value}
                            onClick={() => handleUpdateStatus(apt.id, action.value)}
                            className={cn("text-sm", action.color)}
                          >
                            {action.value === "confirmed" && <CheckCircle2 className="mr-2 h-3.5 w-3.5" />}
                            {action.value === "in_progress" && <Clock className="mr-2 h-3.5 w-3.5" />}
                            {action.value === "completed" && <CheckCircle2 className="mr-2 h-3.5 w-3.5" />}
                            {action.value === "cancelled" && <XCircle className="mr-2 h-3.5 w-3.5" />}
                            {action.label}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => handleDelete(apt.id, apt.patientName)}
                          data-testid={`button-delete-${apt.id}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Excluir agendamento</TooltipContent>
                    </Tooltip>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Create Appointment Modal */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle className="text-lg">Novo Agendamento</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-1">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="professionalId"
                  render={({ field }) => (
                    <FormItem className="col-span-2">
                      <FormLabel>Profissional</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value?.toString()}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione o profissional..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {professionals?.map(p => (
                            <SelectItem key={p.id} value={p.id.toString()}>
                              {p.name} <span className="text-muted-foreground">· {p.specialty}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="procedureId"
                  render={({ field }) => (
                    <FormItem className="col-span-2">
                      <FormLabel>Procedimento</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value?.toString()}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione o procedimento..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {procedures?.map(p => (
                            <SelectItem key={p.id} value={p.id.toString()}>
                              {p.name} <span className="text-muted-foreground">· {p.durationMinutes}min</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Data</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}
                            >
                              {field.value ? format(field.value, "dd/MM/yyyy") : <span>Escolha a data</span>}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                            locale={ptBR}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="startTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Horário</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value} disabled={!availableSlots}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                !watchProfessional || !watchProcedure
                                  ? "Escolha profissional e procedimento"
                                  : isLoadingSlots
                                  ? "Carregando horários..."
                                  : "Selecione o horário"
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="max-h-[200px]">
                          {availableSlots?.filter(s => s.available).map(slot => (
                            <SelectItem key={slot.time} value={slot.time}>
                              {formatTime(slot.time)}
                            </SelectItem>
                          ))}
                          {availableSlots?.every(s => !s.available) && (
                            <div className="px-3 py-2 text-sm text-muted-foreground text-center">
                              Sem horários disponíveis nesta data
                            </div>
                          )}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="patientId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Paciente</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value?.toString()}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione o paciente..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="max-h-[200px]">
                        {patients?.map(p => (
                          <SelectItem key={p.id} value={p.id.toString()}>
                            {p.fullName} {p.phone && <span className="text-muted-foreground">· {p.phone}</span>}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Observações <span className="text-muted-foreground font-normal">(opcional)</span></FormLabel>
                    <FormControl>
                      <Textarea placeholder="Alguma informação relevante sobre esta consulta..." {...field} className="resize-none" rows={2} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? "Agendando..." : "Confirmar Agendamento"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
