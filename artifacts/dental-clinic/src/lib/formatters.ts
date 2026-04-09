import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "R$ 0,00";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return "";
  if (dateString.length === 10) {
    const [year, month, day] = dateString.split("-").map(Number);
    return format(new Date(year, month - 1, day), "dd/MM/yyyy", { locale: ptBR });
  }
  return format(new Date(dateString), "dd/MM/yyyy", { locale: ptBR });
}

export function formatTime(timeString: string | null | undefined): string {
  if (!timeString) return "";
  return timeString.substring(0, 5);
}

export function getStatusColor(status: string): string {
  switch (status) {
    case "scheduled": return "bg-blue-100 text-blue-800 border-blue-200";
    case "confirmed": return "bg-indigo-100 text-indigo-800 border-indigo-200";
    case "in_progress": return "bg-amber-100 text-amber-800 border-amber-200";
    case "completed": return "bg-green-100 text-green-800 border-green-200";
    case "cancelled": return "bg-gray-100 text-gray-500 border-gray-200";
    default: return "bg-gray-100 text-gray-800 border-gray-200";
  }
}

export function getStatusBorderColor(status: string): string {
  switch (status) {
    case "scheduled": return "border-l-blue-400";
    case "confirmed": return "border-l-indigo-500";
    case "in_progress": return "border-l-amber-400";
    case "completed": return "border-l-green-500";
    case "cancelled": return "border-l-gray-300";
    default: return "border-l-gray-300";
  }
}

export function getStatusRowBg(status: string): string {
  switch (status) {
    case "scheduled": return "bg-blue-50/50 hover:bg-blue-50";
    case "confirmed": return "bg-indigo-50/50 hover:bg-indigo-50";
    case "in_progress": return "bg-amber-50/60 hover:bg-amber-50";
    case "completed": return "bg-green-50/40 hover:bg-green-50";
    case "cancelled": return "bg-gray-50/50 hover:bg-gray-50 opacity-70";
    default: return "hover:bg-muted/30";
  }
}

export function getStatusLabel(status: string): string {
  switch (status) {
    case "scheduled": return "Agendado";
    case "confirmed": return "Confirmado";
    case "in_progress": return "Em atendimento";
    case "completed": return "Finalizado";
    case "cancelled": return "Cancelado";
    default: return status;
  }
}
