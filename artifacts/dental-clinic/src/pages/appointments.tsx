import { useState } from "react";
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
  UpdateAppointmentStatusBodyStatus
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { CalendarIcon, Plus, Trash2, CheckCircle2, XCircle, Clock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { formatTime, getStatusColor, getStatusLabel } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const formSchema = z.object({
  professionalId: z.coerce.number().min(1, "Profissional é obrigatório"),
  patientId: z.coerce.number().min(1, "Paciente é obrigatório"),
  procedureId: z.coerce.number().min(1, "Procedimento é obrigatório"),
  date: z.date({ required_error: "Data é obrigatória" }),
  startTime: z.string().min(1, "Horário é obrigatório"),
  notes: z.string().optional(),
});

export default function Appointments() {
  const queryClient = useQueryClient();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedProfessional, setSelectedProfessional] = useState<string>("all");
  
  const { data: professionals } = useListProfessionals();
  const { data: procedures } = useListProcedures();
  const { data: patients } = useListPatients();
  
  const dateStr = format(selectedDate, "yyyy-MM-dd");
  const professionalId = selectedProfessional === "all" ? undefined : parseInt(selectedProfessional);
  
  const { data: appointments, isLoading } = useListAppointments({
    date: dateStr,
    professionalId,
  });

  const statusMutation = useUpdateAppointmentStatus();
  const deleteMutation = useDeleteAppointment();
  const createMutation = useCreateAppointment();

  const [isCreateOpen, setIsCreateOpen] = useState(false);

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
      }
    }
  );

  const handleUpdateStatus = (id: number, status: UpdateAppointmentStatusBodyStatus) => {
    statusMutation.mutate(
      { id, data: { status } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
          toast.success("Status atualizado");
        },
      }
    );
  };

  const handleDelete = (id: number) => {
    if (!confirm("Tem certeza que deseja cancelar e excluir este agendamento?")) return;
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
          toast.success("Agendamento excluído");
        },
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
          queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
          
          const patient = patients?.find(p => p.id === newApt.patientId);
          const time = formatTime(newApt.startTime);
          const date = format(new Date(newApt.date), "dd/MM/yyyy");
          
          toast.success(`Confirmação enviada via WhatsApp: Olá ${patient?.fullName || ''}, seu horário foi agendado para ${date} às ${time}.`, {
            duration: 6000,
          });
          
          setIsCreateOpen(false);
          form.reset();
        },
        onError: () => toast.error("Erro ao criar agendamento"),
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Agenda</h1>
          <p className="text-muted-foreground">Gerencie consultas e horários.</p>
        </div>
        <Button onClick={() => setIsCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Novo Agendamento
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        <div className="w-full md:w-auto space-y-4">
          <div className="bg-card border rounded-lg p-3">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={(date) => date && setSelectedDate(date)}
              className="rounded-md mx-auto"
              locale={ptBR}
            />
          </div>
          
          <div className="space-y-2">
            <label className="text-sm font-medium">Filtrar Profissional</label>
            <Select value={selectedProfessional} onValueChange={setSelectedProfessional}>
              <SelectTrigger>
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

        <div className="flex-1 bg-card border rounded-lg overflow-hidden flex flex-col">
          <div className="p-4 border-b bg-muted/30">
            <h3 className="font-semibold">
              Consultas para {format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}
            </h3>
          </div>
          
          <div className="flex-1 p-0">
            {isLoading ? (
              <div className="p-8 text-center text-muted-foreground">Carregando agenda...</div>
            ) : appointments?.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center justify-center">
                <CalendarIcon className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
                <p className="text-muted-foreground font-medium">Nenhum agendamento para este dia.</p>
              </div>
            ) : (
              <div className="divide-y">
                {appointments?.map(apt => (
                  <div key={apt.id} className="p-4 flex flex-col sm:flex-row gap-4 hover:bg-muted/30 transition-colors">
                    <div className="flex-shrink-0 w-24 text-center sm:text-left">
                      <div className="font-bold text-lg">{formatTime(apt.startTime)}</div>
                      <div className="text-xs text-muted-foreground">{formatTime(apt.endTime)}</div>
                    </div>
                    
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-lg">{apt.patientName}</span>
                        <Badge variant="outline" className={getStatusColor(apt.status)}>
                          {getStatusLabel(apt.status)}
                        </Badge>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {apt.procedureName} • {apt.professionalName}
                      </div>
                      {apt.notes && (
                        <div className="text-xs bg-accent/20 p-2 rounded mt-2 inline-block">
                          {apt.notes}
                        </div>
                      )}
                    </div>
                    
                    <div className="flex sm:flex-col items-center justify-end gap-2 shrink-0">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="w-full sm:w-[130px]">
                            Status
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleUpdateStatus(apt.id, "confirmed")}>
                            <CheckCircle2 className="mr-2 h-4 w-4 text-indigo-500" /> Confirmar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleUpdateStatus(apt.id, "in_progress")}>
                            <Clock className="mr-2 h-4 w-4 text-amber-500" /> Em atendimento
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleUpdateStatus(apt.id, "completed")}>
                            <CheckCircle2 className="mr-2 h-4 w-4 text-green-500" /> Finalizar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleUpdateStatus(apt.id, "cancelled")}>
                            <XCircle className="mr-2 h-4 w-4 text-red-500" /> Cancelar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                      
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(apt.id)} className="text-destructive w-full sm:w-[130px]">
                        <Trash2 className="mr-2 h-4 w-4" /> Excluir
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Novo Agendamento</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="professionalId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Profissional</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value?.toString()}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {professionals?.map(p => (
                          <SelectItem key={p.id} value={p.id.toString()}>{p.name} ({p.specialty})</SelectItem>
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
                  <FormItem>
                    <FormLabel>Procedimento</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value?.toString()}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {procedures?.map(p => (
                          <SelectItem key={p.id} value={p.id.toString()}>{p.name} ({p.durationMinutes}min)</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="mb-2">Data</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant={"outline"}
                              className={cn(
                                "w-full pl-3 text-left font-normal",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              {field.value ? (
                                format(field.value, "dd/MM/yyyy")
                              ) : (
                                <span>Escolha a data</span>
                              )}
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
                      <Select onValueChange={field.onChange} value={field.value} disabled={!availableSlots || availableSlots.length === 0}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={isLoadingSlots ? "Carregando..." : "Horário"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="max-h-[200px]">
                          {availableSlots?.map(slot => (
                            <SelectItem 
                              key={slot.time} 
                              value={slot.time}
                              disabled={!slot.available}
                            >
                              {formatTime(slot.time)} {slot.available ? "" : "(Ocupado)"}
                            </SelectItem>
                          ))}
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
                    <Select onValueChange={field.onChange} defaultValue={field.value?.toString()}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="max-h-[200px]">
                        {patients?.map(p => (
                          <SelectItem key={p.id} value={p.id.toString()}>{p.fullName} ({p.cpf || p.phone})</SelectItem>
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
                    <FormLabel>Observações (Opcional)</FormLabel>
                    <FormControl>
                      <Textarea placeholder="..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  Confirmar Agendamento
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
