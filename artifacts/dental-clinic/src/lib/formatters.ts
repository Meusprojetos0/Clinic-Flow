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
  const date = new Date(dateString);
  // adjust for timezone issues if date string is just YYYY-MM-DD
  if (dateString.length === 10) {
    const [year, month, day] = dateString.split("-").map(Number);
    return format(new Date(year, month - 1, day), "dd/MM/yyyy", { locale: ptBR });
  }
  return format(date, "dd/MM/yyyy", { locale: ptBR });
}

export function formatTime(timeString: string | null | undefined): string {
  if (!timeString) return "";
  // assuming HH:MM
  return timeString.substring(0, 5);
}

export function getStatusColor(status: string): string {
  switch (status) {
    case "scheduled": return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
    case "confirmed": return "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200";
    case "in_progress": return "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200";
    case "completed": return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200";
    case "cancelled": return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
    default: return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200";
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
