import { logger } from "./logger";

export interface AppointmentNotification {
  patientName: string;
  patientPhone: string;
  professionalName: string;
  procedureName: string;
  date: string;
  time: string;
}

export function sendWhatsAppConfirmation(notification: AppointmentNotification): void {
  const message =
    `Olá ${notification.patientName}! ✅ Seu agendamento foi confirmado.\n` +
    `📅 Data: ${formatDatePtBR(notification.date)}\n` +
    `🕐 Horário: ${notification.time}\n` +
    `👨‍⚕️ Profissional: ${notification.professionalName}\n` +
    `💉 Procedimento: ${notification.procedureName}\n\n` +
    `Em caso de dúvidas, entre em contato conosco. Consultório Odontológico.`;

  logger.info(
    {
      type: "whatsapp_notification",
      recipient: notification.patientPhone,
      patientName: notification.patientName,
      date: notification.date,
      time: notification.time,
    },
    `[WhatsApp/SMS] ${message}`
  );
}

export function sendCancellationNotification(patientName: string, patientPhone: string, date: string, time: string): void {
  const message =
    `Olá ${patientName}, seu agendamento do dia ${formatDatePtBR(date)} às ${time} foi cancelado. ` +
    `Entre em contato para reagendar. Consultório Odontológico.`;

  logger.info(
    {
      type: "whatsapp_cancellation",
      recipient: patientPhone,
      patientName,
      date,
      time,
    },
    `[WhatsApp/SMS] ${message}`
  );
}

function formatDatePtBR(dateStr: string): string {
  const [year, month, day] = dateStr.split("-");
  return `${day}/${month}/${year}`;
}
