import { useState } from "react";
import { 
  useListProfessionals, 
  useCreateProfessional, 
  useUpdateProfessional, 
  useDeleteProfessional,
  getListProfessionalsQueryKey,
  Professional
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Clock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Checkbox } from "@/components/ui/checkbox";

const formSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  specialty: z.string().min(2, "Especialidade é obrigatória"),
  workStartTime: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Formato inválido (HH:MM)"),
  workEndTime: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Formato inválido (HH:MM)"),
  availableDays: z.array(z.string()).min(1, "Selecione pelo menos um dia"),
  bufferMinutes: z.coerce.number().min(0, "Deve ser positivo"),
});

const DAYS = [
  { id: "1", label: "Seg" },
  { id: "2", label: "Ter" },
  { id: "3", label: "Qua" },
  { id: "4", label: "Qui" },
  { id: "5", label: "Sex" },
  { id: "6", label: "Sáb" },
  { id: "0", label: "Dom" },
];

export default function Professionals() {
  const queryClient = useQueryClient();
  const { data: professionals, isLoading } = useListProfessionals();
  const createMutation = useCreateProfessional();
  const updateMutation = useUpdateProfessional();
  const deleteMutation = useDeleteProfessional();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProfessional, setEditingProfessional] = useState<Professional | null>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      specialty: "",
      workStartTime: "08:00",
      workEndTime: "18:00",
      availableDays: ["1", "2", "3", "4", "5"],
      bufferMinutes: 15,
    },
  });

  const openCreateDialog = () => {
    setEditingProfessional(null);
    form.reset({
      name: "",
      specialty: "",
      workStartTime: "08:00",
      workEndTime: "18:00",
      availableDays: ["1", "2", "3", "4", "5"],
      bufferMinutes: 15,
    });
    setIsDialogOpen(true);
  };

  const openEditDialog = (prof: Professional) => {
    setEditingProfessional(prof);
    form.reset({
      name: prof.name,
      specialty: prof.specialty,
      workStartTime: prof.workStartTime,
      workEndTime: prof.workEndTime,
      availableDays: prof.availableDays.split(","),
      bufferMinutes: prof.bufferMinutes,
    });
    setIsDialogOpen(true);
  };

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const data = {
      ...values,
      availableDays: values.availableDays.join(","),
    };

    if (editingProfessional) {
      updateMutation.mutate(
        { id: editingProfessional.id, data },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListProfessionalsQueryKey() });
            toast.success("Profissional atualizado com sucesso!");
            setIsDialogOpen(false);
          },
          onError: () => toast.error("Erro ao atualizar profissional"),
        }
      );
    } else {
      createMutation.mutate(
        { data },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListProfessionalsQueryKey() });
            toast.success("Profissional criado com sucesso!");
            setIsDialogOpen(false);
          },
          onError: () => toast.error("Erro ao criar profissional"),
        }
      );
    }
  };

  const handleDelete = (id: number) => {
    if (!confirm("Tem certeza que deseja excluir este profissional?")) return;
    
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProfessionalsQueryKey() });
          toast.success("Profissional excluído com sucesso!");
        },
        onError: () => toast.error("Erro ao excluir profissional"),
      }
    );
  };

  const formatDays = (daysStr: string) => {
    const days = daysStr.split(",");
    return DAYS.filter(d => days.includes(d.id)).map(d => d.label).join(", ");
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Profissionais</h1>
          <p className="text-muted-foreground">Gerencie a equipe e horários de atendimento.</p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="mr-2 h-4 w-4" /> Novo Profissional
        </Button>
      </div>

      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Especialidade</TableHead>
              <TableHead>Horário</TableHead>
              <TableHead>Dias</TableHead>
              <TableHead>Intervalo</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  Carregando profissionais...
                </TableCell>
              </TableRow>
            ) : professionals?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  Nenhum profissional cadastrado.
                </TableCell>
              </TableRow>
            ) : (
              professionals?.map((prof) => (
                <TableRow key={prof.id}>
                  <TableCell className="font-medium">{prof.name}</TableCell>
                  <TableCell>{prof.specialty}</TableCell>
                  <TableCell>
                    <div className="flex items-center text-muted-foreground">
                      <Clock className="mr-1 h-3 w-3" />
                      {prof.workStartTime.substring(0, 5)} - {prof.workEndTime.substring(0, 5)}
                    </div>
                  </TableCell>
                  <TableCell>{formatDays(prof.availableDays)}</TableCell>
                  <TableCell>{prof.bufferMinutes} min</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => openEditDialog(prof)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(prof.id)} className="text-destructive hover:text-destructive">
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
            <DialogTitle>{editingProfessional ? "Editar Profissional" : "Novo Profissional"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome</FormLabel>
                    <FormControl>
                      <Input placeholder="Dr. João Silva" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="specialty"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Especialidade</FormLabel>
                    <FormControl>
                      <Input placeholder="Ortodontia" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="workStartTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Início (HH:MM)</FormLabel>
                      <FormControl>
                        <Input placeholder="08:00" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="workEndTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fim (HH:MM)</FormLabel>
                      <FormControl>
                        <Input placeholder="18:00" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="bufferMinutes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Intervalo entre consultas (minutos)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="availableDays"
                render={() => (
                  <FormItem>
                    <div className="mb-4">
                      <FormLabel>Dias de Atendimento</FormLabel>
                    </div>
                    <div className="flex flex-wrap gap-4">
                      {DAYS.map((day) => (
                        <FormField
                          key={day.id}
                          control={form.control}
                          name="availableDays"
                          render={({ field }) => {
                            return (
                              <FormItem
                                key={day.id}
                                className="flex flex-row items-start space-x-2 space-y-0"
                              >
                                <FormControl>
                                  <Checkbox
                                    checked={field.value?.includes(day.id)}
                                    onCheckedChange={(checked) => {
                                      return checked
                                        ? field.onChange([...field.value, day.id])
                                        : field.onChange(
                                            field.value?.filter(
                                              (value) => value !== day.id
                                            )
                                          )
                                    }}
                                  />
                                </FormControl>
                                <FormLabel className="font-normal cursor-pointer">
                                  {day.label}
                                </FormLabel>
                              </FormItem>
                            )
                          }}
                        />
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                  {editingProfessional ? "Salvar Alterações" : "Criar Profissional"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
