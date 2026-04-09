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
import { Plus, Pencil, Trash2, Clock, Stethoscope } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const formSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  specialty: z.string().min(2, "Especialidade é obrigatória"),
  workStartTime: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Formato HH:MM"),
  workEndTime: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Formato HH:MM"),
  availableDays: z.array(z.string()).min(1, "Selecione pelo menos um dia"),
  bufferMinutes: z.coerce.number().min(0, "Deve ser ≥ 0"),
});

// Days in order: Dom, Seg, Ter, Qua, Qui, Sex, Sáb
const DAYS = [
  { id: "0", label: "Dom", short: "D" },
  { id: "1", label: "Seg", short: "S" },
  { id: "2", label: "Ter", short: "T" },
  { id: "3", label: "Qua", short: "Q" },
  { id: "4", label: "Qui", short: "Q" },
  { id: "5", label: "Sex", short: "S" },
  { id: "6", label: "Sáb", short: "S" },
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
      workStartTime: "09:00",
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
      workStartTime: "09:00",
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
    const data = { ...values, availableDays: values.availableDays.join(",") };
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

  const handleDelete = (id: number, name: string) => {
    if (!confirm(`Excluir o profissional "${name}"?`)) return;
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
        <Button onClick={openCreateDialog} data-testid="button-new-professional">
          <Plus className="mr-2 h-4 w-4" /> Novo Profissional
        </Button>
      </div>

      <div className="border rounded-xl overflow-hidden bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead className="font-semibold">Nome</TableHead>
              <TableHead className="font-semibold">Especialidade</TableHead>
              <TableHead className="font-semibold">Horário</TableHead>
              <TableHead className="font-semibold">Dias</TableHead>
              <TableHead className="font-semibold">Intervalo</TableHead>
              <TableHead className="text-right font-semibold">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-10 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : professionals?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Stethoscope className="h-8 w-8 opacity-30" />
                    <p>Nenhum profissional cadastrado.</p>
                    <Button variant="outline" size="sm" onClick={openCreateDialog}>
                      <Plus className="h-3.5 w-3.5 mr-1.5" /> Adicionar profissional
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              professionals?.map((prof) => (
                <TableRow key={prof.id} className="hover:bg-muted/30">
                  <TableCell className="font-semibold">{prof.name}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="font-normal">{prof.specialty}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      <span className="text-sm">{prof.workStartTime.substring(0, 5)} - {prof.workEndTime.substring(0, 5)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{formatDays(prof.availableDays)}</TableCell>
                  <TableCell className="text-sm">{prof.bufferMinutes} min</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditDialog(prof)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => handleDelete(prof.id, prof.name)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>{editingProfessional ? "Editar Profissional" : "Novo Profissional"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 pt-1">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome Completo</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: Dr. Carlos Mendes" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="specialty"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Especialidade</FormLabel>
                      <FormControl>
                        <Input placeholder="Ex: Ortodontia" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="bufferMinutes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Intervalo (min)</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} max={60} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Days of week — visually styled like the reference screenshot */}
              <FormField
                control={form.control}
                name="availableDays"
                render={() => (
                  <FormItem>
                    <FormLabel>Dias de Atendimento</FormLabel>
                    <div className="flex gap-2 flex-wrap mt-1">
                      {DAYS.map((day) => (
                        <FormField
                          key={day.id}
                          control={form.control}
                          name="availableDays"
                          render={({ field }) => {
                            const checked = field.value?.includes(day.id);
                            return (
                              <FormItem className="space-y-0">
                                <FormControl>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (checked) {
                                        field.onChange(field.value.filter((v) => v !== day.id));
                                      } else {
                                        field.onChange([...field.value, day.id]);
                                      }
                                    }}
                                    className={cn(
                                      "w-11 h-11 rounded-full text-xs font-semibold border-2 transition-all duration-150 cursor-pointer select-none",
                                      checked
                                        ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                        : "bg-background text-muted-foreground border-border hover:border-primary/50 hover:text-foreground"
                                    )}
                                  >
                                    {day.label}
                                  </button>
                                </FormControl>
                              </FormItem>
                            );
                          }}
                        />
                      ))}
                    </div>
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
                      <FormLabel>Horário Início</FormLabel>
                      <FormControl>
                        <Input type="time" {...field} />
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
                      <FormLabel>Horário Fim</FormLabel>
                      <FormControl>
                        <Input type="time" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter className="pt-2">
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
