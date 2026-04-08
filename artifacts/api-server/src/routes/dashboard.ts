import { Router, type IRouter } from "express";
import { eq, sql, and } from "drizzle-orm";
import { db, appointmentsTable, patientsTable, professionalsTable, proceduresTable, financialRecordsTable } from "@workspace/db";
import {
  GetDashboardSummaryResponse,
  GetTodayAppointmentsResponse,
  GetRevenueByMonthResponse,
  GetAppointmentsByStatusResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function todayDate(): string {
  return new Date().toISOString().split("T")[0];
}

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const today = todayDate();
  const currentMonth = today.slice(0, 7);

  const [{ count: totalPatients }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(patientsTable);

  const [{ count: totalProfessionals }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(professionalsTable);

  const [{ count: totalAppointmentsToday }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(appointmentsTable)
    .where(eq(appointmentsTable.date, today));

  const [{ count: totalAppointmentsThisMonth }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(appointmentsTable)
    .where(sql`${appointmentsTable.date} LIKE ${currentMonth + "%"}`);

  const paidRecords = await db
    .select({ amount: financialRecordsTable.amount })
    .from(financialRecordsTable)
    .leftJoin(appointmentsTable, eq(financialRecordsTable.appointmentId, appointmentsTable.id))
    .where(
      and(
        eq(financialRecordsTable.paymentStatus, "paid"),
        sql`${appointmentsTable.date} LIKE ${currentMonth + "%"}`
      )
    );
  const revenueThisMonth = paidRecords.reduce((sum, r) => sum + r.amount, 0);

  const pendingRecords = await db
    .select({ amount: financialRecordsTable.amount })
    .from(financialRecordsTable)
    .where(eq(financialRecordsTable.paymentStatus, "pending"));
  const pendingPayments = pendingRecords.reduce((sum, r) => sum + r.amount, 0);

  res.json(GetDashboardSummaryResponse.parse({
    totalPatients,
    totalAppointmentsToday,
    totalAppointmentsThisMonth,
    revenueThisMonth,
    pendingPayments,
    totalProfessionals,
  }));
});

router.get("/dashboard/today-appointments", async (_req, res): Promise<void> => {
  const today = todayDate();

  const appointments = await db
    .select({
      id: appointmentsTable.id,
      professionalId: appointmentsTable.professionalId,
      patientId: appointmentsTable.patientId,
      procedureId: appointmentsTable.procedureId,
      date: appointmentsTable.date,
      startTime: appointmentsTable.startTime,
      endTime: appointmentsTable.endTime,
      status: appointmentsTable.status,
      notes: appointmentsTable.notes,
      professionalName: professionalsTable.name,
      patientName: patientsTable.fullName,
      procedureName: proceduresTable.name,
      procedurePrice: proceduresTable.price,
      createdAt: appointmentsTable.createdAt,
      updatedAt: appointmentsTable.updatedAt,
    })
    .from(appointmentsTable)
    .leftJoin(professionalsTable, eq(appointmentsTable.professionalId, professionalsTable.id))
    .leftJoin(patientsTable, eq(appointmentsTable.patientId, patientsTable.id))
    .leftJoin(proceduresTable, eq(appointmentsTable.procedureId, proceduresTable.id))
    .where(eq(appointmentsTable.date, today))
    .orderBy(appointmentsTable.startTime);

  res.json(GetTodayAppointmentsResponse.parse(appointments));
});

router.get("/dashboard/revenue-by-month", async (_req, res): Promise<void> => {
  const currentYear = new Date().getFullYear();

  const records = await db
    .select({
      amount: financialRecordsTable.amount,
      appointmentDate: appointmentsTable.date,
      paymentStatus: financialRecordsTable.paymentStatus,
    })
    .from(financialRecordsTable)
    .leftJoin(appointmentsTable, eq(financialRecordsTable.appointmentId, appointmentsTable.id))
    .where(
      and(
        eq(financialRecordsTable.paymentStatus, "paid"),
        sql`${appointmentsTable.date} LIKE ${currentYear + "-%"}`
      )
    );

  const monthNames = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

  const byMonth: Record<string, { revenue: number; count: number }> = {};
  for (let i = 0; i < 12; i++) {
    const key = `${currentYear}-${String(i + 1).padStart(2, "0")}`;
    byMonth[key] = { revenue: 0, count: 0 };
  }

  for (const record of records) {
    if (record.appointmentDate) {
      const key = record.appointmentDate.slice(0, 7);
      if (byMonth[key] !== undefined) {
        byMonth[key].revenue += record.amount;
        byMonth[key].count += 1;
      }
    }
  }

  const result = Object.entries(byMonth).map(([key, val]) => {
    const monthIndex = parseInt(key.split("-")[1], 10) - 1;
    return {
      month: monthNames[monthIndex],
      revenue: val.revenue,
      count: val.count,
    };
  });

  res.json(GetRevenueByMonthResponse.parse(result));
});

router.get("/dashboard/appointments-by-status", async (_req, res): Promise<void> => {
  const statuses = ["scheduled", "confirmed", "in_progress", "completed", "cancelled"];
  const result = [];

  for (const status of statuses) {
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(appointmentsTable)
      .where(eq(appointmentsTable.status, status));
    result.push({ status, count });
  }

  res.json(GetAppointmentsByStatusResponse.parse(result));
});

export default router;
