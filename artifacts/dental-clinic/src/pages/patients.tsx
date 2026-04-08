import { useState } from "react";
import { 
  useListPatients,
  useCreatePatient,
  useUpdatePatient,
  useDeletePatient,
  useGetPatientHistory,
  getListPatientsQueryKey,
  Patient
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, History, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { formatCurrency, formatDate, formatTime, getStatusLabel, getStatusColor } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";

const formSchema = z.object({
  fullName: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  phone: z.string().min(10, "Telefone inválido"),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  cpf: z.string().optional().or(z.literal("")),
  observations: z.string().optional(),
});

function PatientHistorySheet({ patientId, open, onOpenChange }: { patientId: number | null, open: boolean, onOpenChange: (o: boolean) => void }) {
  const { data: history, isLoading } = useGetPatientHistory(patientId || 0, {
    query: { enabled: !!patientId }
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-xl overflow-y-auto">
        <SheetHeader className="mb-6">
          <SheetTitle>Histórico do Paciente</SheetTitle>
          <SheetDescription>
            {history?.patient?.fullName}
          </SheetDescription>
        </SheetHeader>
        
        {isLoading ? (
          <div className="py-8 text-center text-muted-foreground">Carregando histórico...</div>
        ) : history ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-muted p-4 rounded-lg">
                <div className="text-sm text-muted-foreground mb-1">Total de Consultas</div>
                <div className="text-2xl font-bold">{history.totalAppointments}</div>
              </div>
              <div className="bg-muted p-4 rounded-lg">
                <div className="text-sm text-muted-foreground mb-1">Valor Total</div>
                <div className="text-2xl font-bold">{formatCurrency(history.totalPaid)}</div>
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-lg mb-4">Consultas Anteriores</h3>
              {history.appointments.length === 0 ? (
                <p className="text-muted-foreground text-sm">Nenhuma consulta registrada.</p>
              ) : (
                <div className="space-y-4">
                  {history.appointments.map(apt => (
                    <div key={apt.id} className="border p-4 rounded-lg space-y-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-medium">{formatDate(apt.date)} às {formatTime(apt.startTime)}</div>
                          <div className="text-sm text-muted-foreground">{apt.procedureName} com {apt.professionalName}</div>
                        </div>
                        <Badge variant="outline" className={getStatusColor(apt.status)}>
                          {getStatusLabel(apt.status)}
                        </Badge>
                      </div>
                      {apt.notes && (
                        <div className="text-sm bg-muted/50 p-2 rounded mt-2">
                          <span className="font-medium">Notas:</span> {apt.notes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-muted-foreground">Paciente não encontrado.</div>
        )}
      </SheetContent>
    </Sheet>
  );
}

export default function Patients() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  
  // simple debounce
  useState(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 500);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: patients, isLoading } = useListPatients({ search: debouncedSearch || undefined });
  const createMutation = useCreatePatient();
  const updateMutation = useUpdatePatient();
  const deleteMutation = useDeletePatient();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  
  const [historyPatientId, setHistoryPatientId] = useState<number | null>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fullName: "",
      phone: "",
      email: "",
      cpf: "",
      observations: "",
    },
  });

  const openCreateDialog = () => {
    setEditingPatient(null);
    form.reset({
      fullName: "",
      phone: "",
      email: "",
      cpf: "",
      observations: "",
    });
    setIsDialogOpen(true);
  };

  const openEditDialog = (patient: Patient) => {
    setEditingPatient(patient);
    form.reset({
      fullName: patient.fullName,
      phone: patient.phone,
      email: patient.email || "",
      cpf: patient.cpf || "",
      observations: patient.observations || "",
    });
    setIsDialogOpen(true);
  };

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const data = {
      ...values,
      email: values.email || null,
      cpf: values.cpf || null,
      observations: values.observations || null,
    };

    if (editingPatient) {
      updateMutation.mutate(
        { id: editingPatient.id, data },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListPatientsQueryKey() });
            toast.success("Paciente atualizado com sucesso!");
            setIsDialogOpen(false);
          },
          onError: () => toast.error("Erro ao atualizar paciente"),
        }
      );
    } else {
      createMutation.mutate(
        { data },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListPatientsQueryKey() });
            toast.success("Paciente cadastrado com sucesso!");
            setIsDialogOpen(false);
          },
          onError: () => toast.error("Erro ao cadastrar paciente"),
        }
      );
    }
  };

  const handleDelete = (id: number) => {
    if (!confirm("Tem certeza que deseja excluir este paciente?")) return;
    
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListPatientsQueryKey() });
          toast.success("Paciente excluído com sucesso!");
        },
        onError: () => toast.error("Erro ao excluir paciente"),
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Pacientes</h1>
          <p className="text-muted-foreground">Gerenciamento de prontuários e contatos.</p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="mr-2 h-4 w-4" /> Novo Paciente
        </Button>
      </div>

      <div className="flex items-center gap-2 max-w-sm">
        <Search className="h-4 w-4 text-muted-foreground" />
        <Input 
          placeholder="Buscar por nome..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="border rounded-md bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Telefone</TableHead>
              <TableHead>CPF</TableHead>
              <TableHead>Cadastro</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                  Carregando pacientes...
                </TableCell>
              </TableRow>
            ) : patients?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                  Nenhum paciente encontrado.
                </TableCell>
              </TableRow>
            ) : (
              patients?.map((patient) => (
                <TableRow key={patient.id}>
                  <TableCell className="font-medium">{patient.fullName}</TableCell>
                  <TableCell>{patient.phone}</TableCell>
                  <TableCell>{patient.cpf || "-"}</TableCell>
                  <TableCell>{formatDate(patient.createdAt)}</TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button variant="ghost" size="icon" onClick={() => setHistoryPatientId(patient.id)} title="Histórico">
                      <History className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => openEditDialog(patient)} title="Editar">
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(patient.id)} className="text-destructive hover:text-destructive" title="Excluir">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingPatient ? "Editar Paciente" : "Novo Paciente"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="fullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome Completo</FormLabel>
                    <FormControl>
                      <Input placeholder="Maria Souza" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Telefone</FormLabel>
                      <FormControl>
                        <Input placeholder="(11) 99999-9999" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="cpf"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>CPF</FormLabel>
                      <FormControl>
                        <Input placeholder="000.000.000-00" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>E-mail (Opcional)</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="maria@email.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="observations"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Observações</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Alergias, medicamentos em uso..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                  {editingPatient ? "Salvar Alterações" : "Cadastrar Paciente"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <PatientHistorySheet 
        patientId={historyPatientId} 
        open={historyPatientId !== null} 
        onOpenChange={(open) => !open && setHistoryPatientId(null)} 
      />
    </div>
  );
}
