import { useState } from "react";
import { 
  useListFinancialRecords, 
  useUpdateFinancialRecord,
  getListFinancialRecordsQueryKey,
  UpdateFinancialRecordBodyPaymentStatus
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, DollarSign, Wallet, AlertCircle } from "lucide-react";
import { format } from "date-fns";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/lib/formatters";

export default function Financial() {
  const queryClient = useQueryClient();
  const { data: records, isLoading } = useListFinancialRecords();
  const updateMutation = useUpdateFinancialRecord();

  const handleMarkAsPaid = (id: number) => {
    updateMutation.mutate(
      { 
        id, 
        data: { 
          paymentStatus: "paid",
          paymentDate: format(new Date(), "yyyy-MM-dd")
        } 
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListFinancialRecordsQueryKey() });
          toast.success("Pagamento registrado com sucesso!");
        },
        onError: () => toast.error("Erro ao registrar pagamento")
      }
    );
  };

  const totalRevenue = records?.reduce((sum, r) => sum + r.amount, 0) || 0;
  const totalPaid = records?.filter(r => r.paymentStatus === "paid").reduce((sum, r) => sum + r.amount, 0) || 0;
  const totalPending = records?.filter(r => r.paymentStatus === "pending").reduce((sum, r) => sum + r.amount, 0) || 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Financeiro</h1>
        <p className="text-muted-foreground">Controle de pagamentos e receitas.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Receita Prevista</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(totalRevenue)}</div>
          </CardContent>
        </Card>
        
        <Card className="bg-primary/5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recebido</CardTitle>
            <DollarSign className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{formatCurrency(totalPaid)}</div>
          </CardContent>
        </Card>

        <Card className="bg-destructive/5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">A Receber</CardTitle>
            <AlertCircle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{formatCurrency(totalPending)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="border rounded-md bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data Consulta</TableHead>
              <TableHead>Paciente</TableHead>
              <TableHead>Procedimento</TableHead>
              <TableHead>Profissional</TableHead>
              <TableHead>Valor</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  Carregando registros financeiros...
                </TableCell>
              </TableRow>
            ) : records?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  Nenhum registro encontrado.
                </TableCell>
              </TableRow>
            ) : (
              records?.map((record) => (
                <TableRow key={record.id}>
                  <TableCell>{formatDate(record.appointmentDate)}</TableCell>
                  <TableCell className="font-medium">{record.patientName}</TableCell>
                  <TableCell>{record.procedureName}</TableCell>
                  <TableCell className="text-muted-foreground">{record.professionalName}</TableCell>
                  <TableCell className="font-semibold">{formatCurrency(record.amount)}</TableCell>
                  <TableCell>
                    {record.paymentStatus === "paid" ? (
                      <Badge variant="outline" className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                        Pago em {formatDate(record.paymentDate)}
                      </Badge>
                    ) : record.paymentStatus === "pending" ? (
                      <Badge variant="outline" className="bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200">
                        Pendente
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                        Cancelado
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {record.paymentStatus === "pending" && (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => handleMarkAsPaid(record.id)}
                        className="text-green-600 hover:text-green-700 hover:bg-green-50"
                      >
                        <CheckCircle2 className="h-4 w-4 mr-2" /> Dar Baixa
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
