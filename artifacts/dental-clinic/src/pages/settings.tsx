import { useState } from "react";
import { format } from "date-fns";
import {
  useListBlocks,
  useCreateBlock,
  useDeleteBlock,
  useListProfessionals,
  getListBlocksQueryKey,
  CreateBlockBodyReason
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { CalendarIcon, Trash2, CalendarX2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { formatTime, formatDate } from "@/lib/formatters";

const REASONS = [
  { id: "vacation", label: "Férias" },
  { id: "lunch", label: "Almoço" },
  { id: "unavailable", label: "Indisponível" },
  { id: "other", label: "Outro" },
];

const formSchema = z.object({
  professionalId: z.coerce.number().min(1, "Profissional é obrigatório"),
  date: z.date({ required_error: "Data é obrigatória" }),
  startTime: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Formato inválido"),
  endTime: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Formato inválido"),
  reason: z.enum(["vacation", "lunch", "unavailable", "other"] as const),
  description: z.string().optional(),
});

export default function Settings() {
  const queryClient = useQueryClient();
  const { data: professionals } = useListProfessionals();
  const { data: blocks, isLoading: isLoadingBlocks } = useListBlocks();
  
  const createMutation = useCreateBlock();
  const deleteMutation = useDeleteBlock();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      startTime: "12:00",
      endTime: "13:00",
      reason: "lunch",
      description: "",
    },
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const data = {
      ...values,
      date: format(values.date, "yyyy-MM-dd"),
    };

    createMutation.mutate(
      { data },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListBlocksQueryKey() });
          toast.success("Bloqueio de agenda criado com sucesso");
          form.reset({
            startTime: "12:00",
            endTime: "13:00",
            reason: "lunch",
            description: "",
          });
        },
        onError: () => toast.error("Erro ao criar bloqueio"),
      }
    );
  };

  const handleDelete = (id: number) => {
    if (!confirm("Remover este bloqueio de agenda?")) return;
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListBlocksQueryKey() });
          toast.success("Bloqueio removido");
        },
      }
    );
  };

  const getReasonLabel = (reason: string) => {
    return REASONS.find(r => r.id === reason)?.label || reason;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Configurações</h1>
        <p className="text-muted-foreground">Preferências e bloqueios de agenda.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Adicionar Bloqueio</CardTitle>
            <CardDescription>
              Bloqueie horários na agenda para evitar marcações indevidas.
            </CardDescription>
          </CardHeader>
          <CardContent>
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
                            <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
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
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="startTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Início</FormLabel>
                        <FormControl>
                          <Input placeholder="12:00" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="endTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Fim</FormLabel>
                        <FormControl>
                          <Input placeholder="13:00" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="reason"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Motivo</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {REASONS.map(r => (
                            <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Descrição (Opcional)</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                  Criar Bloqueio
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bloqueios Ativos</CardTitle>
            <CardDescription>
              Horários atualmente indisponíveis na agenda.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingBlocks ? (
              <div className="py-4 text-center text-muted-foreground">Carregando...</div>
            ) : blocks?.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center text-muted-foreground">
                <CalendarX2 className="h-8 w-8 mb-2 opacity-50" />
                <p>Nenhum bloqueio registrado.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {blocks?.map((block) => {
                  const prof = professionals?.find(p => p.id === block.professionalId);
                  return (
                    <div key={block.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="space-y-1">
                        <div className="font-medium text-sm">
                          {formatDate(block.date)} • {formatTime(block.startTime)} às {formatTime(block.endTime)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {prof?.name} • {getReasonLabel(block.reason)}
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(block.id)} className="text-destructive hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
