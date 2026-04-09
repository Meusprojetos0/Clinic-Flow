import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, appointmentsTable, professionalsTable, patientsTable, proceduresTable, blocksTable, financialRecordsTable } from "@workspace/db";
import { sendWhatsAppConfirmation, sendCancellationNotification } from "../lib/notifications";
import {
  ListAppointmentsResponse,
  ListAppointmentsQueryParams,
  CreateAppointmentBody,
  GetAppointmentParams,
  GetAppointmentResponse,
  UpdateAppointmentParams,
  UpdateAppointmentBody,
  UpdateAppointmentResponse,
  DeleteAppointmentParams,
  UpdateAppointmentStatusParams,
  UpdateAppointmentStatusBody,
  UpdateAppointmentStatusResponse,
  GetAvailableSlotsQueryParams,
  GetAvailableSlotsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

const BASE_SELECT = {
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
};

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

router.get("/appointments/available-slots", async (req, res): Promise<void> => {
  const queryParams = GetAvailableSlotsQueryParams.safeParse(req.query);
  if (!queryParams.success) {
    res.status(400).json({ error: queryParams.error.message });
    return;
  }

  const { professionalId, date, procedureId } = queryParams.data;

  const [professional] = await db.select().from(professionalsTable).where(eq(professionalsTable.id, professionalId));
  if (!professional) {
    res.status(404).json({ error: "Professional not found" });
    return;
  }

  let durationMinutes = 60;
  if (procedureId) {
    const [procedure] = await db.select().from(proceduresTable).where(eq(proceduresTable.id, procedureId));
    if (procedure) {
      durationMinutes = procedure.durationMinutes;
    }
  }

  const existingAppointments = await db
    .select()
    .from(appointmentsTable)
    .where(
      and(
        eq(appointmentsTable.professionalId, professionalId),
        eq(appointmentsTable.date, date)
      )
    );

  const existingBlocks = await db
    .select()
    .from(blocksTable)
    .where(
      and(
        eq(blocksTable.professionalId, professionalId),
        eq(blocksTable.date, date)
      )
    );

  const workStart = timeToMinutes(professional.workStartTime);
  const workEnd = timeToMinutes(professional.workEndTime);
  const buffer = professional.bufferMinutes;

  const slots: { time: string; available: boolean }[] = [];

  for (let start = workStart; start + durationMinutes <= workEnd; start += 30) {
    const end = start + durationMinutes;
    const slotTime = minutesToTime(start);

    let isAvailable = true;

    for (const appt of existingAppointments) {
      if (appt.status === "cancelled") continue;
      const apptStart = timeToMinutes(appt.startTime);
      const apptEnd = timeToMinutes(appt.endTime) + buffer;
      if (start < apptEnd && end > apptStart) {
        isAvailable = false;
        break;
      }
    }

    if (isAvailable) {
      for (const block of existingBlocks) {
        const blockStart = timeToMinutes(block.startTime);
        const blockEnd = timeToMinutes(block.endTime);
        if (start < blockEnd && end > blockStart) {
          isAvailable = false;
          break;
        }
      }
    }

    slots.push({ time: slotTime, available: isAvailable });
  }

  res.json(GetAvailableSlotsResponse.parse(slots));
});

router.get("/appointments", async (req, res): Promise<void> => {
  const queryParams = ListAppointmentsQueryParams.safeParse(req.query);

  let query = db
    .select(BASE_SELECT)
    .from(appointmentsTable)
    .leftJoin(professionalsTable, eq(appointmentsTable.professionalId, professionalsTable.id))
    .leftJoin(patientsTable, eq(appointmentsTable.patientId, patientsTable.id))
    .leftJoin(proceduresTable, eq(appointmentsTable.procedureId, proceduresTable.id));

  const conditions = [];

  if (queryParams.success) {
    const { date, professionalId, patientId, status } = queryParams.data;
    if (date) conditions.push(eq(appointmentsTable.date, date));
    if (professionalId) conditions.push(eq(appointmentsTable.professionalId, professionalId));
    if (patientId) conditions.push(eq(appointmentsTable.patientId, patientId));
    if (status) conditions.push(eq(appointmentsTable.status, status));
  }

  const appointments = conditions.length > 0
    ? await query.where(and(...conditions)).orderBy(appointmentsTable.startTime)
    : await query.orderBy(appointmentsTable.date, appointmentsTable.startTime);

  res.json(ListAppointmentsResponse.parse(appointments));
});

router.post("/appointments", async (req, res): Promise<void> => {
  const parsed = CreateAppointmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { professionalId, patientId, procedureId, date, startTime, notes } = parsed.data;

  const [procedure] = await db.select().from(proceduresTable).where(eq(proceduresTable.id, procedureId));
  if (!procedure) {
    res.status(404).json({ error: "Procedure not found" });
    return;
  }

  const [professional] = await db.select().from(professionalsTable).where(eq(professionalsTable.id, professionalId));
  if (!professional) {
    res.status(404).json({ error: "Professional not found" });
    return;
  }

  const startMinutes = timeToMinutes(startTime);
  const endMinutes = startMinutes + procedure.durationMinutes;
  const endTime = minutesToTime(endMinutes);

  const conflicting = await db
    .select()
    .from(appointmentsTable)
    .where(
      and(
        eq(appointmentsTable.professionalId, professionalId),
        eq(appointmentsTable.date, date)
      )
    );

  for (const appt of conflicting) {
    if (appt.status === "cancelled") continue;
    const apptStart = timeToMinutes(appt.startTime);
    const apptEnd = timeToMinutes(appt.endTime) + professional.bufferMinutes;
    if (startMinutes < apptEnd && endMinutes > apptStart) {
      res.status(409).json({ error: "Time slot not available" });
      return;
    }
  }

  const [appointment] = await db
    .insert(appointmentsTable)
    .values({ professionalId, patientId, procedureId, date, startTime, endTime, notes: notes ?? null, status: "scheduled" })
    .returning();

  await db.insert(financialRecordsTable).values({
    appointmentId: appointment.id,
    amount: procedure.price,
    paymentStatus: "pending",
    paymentDate: null,
  });

  const [result] = await db
    .select(BASE_SELECT)
    .from(appointmentsTable)
    .leftJoin(professionalsTable, eq(appointmentsTable.professionalId, professionalsTable.id))
    .leftJoin(patientsTable, eq(appointmentsTable.patientId, patientsTable.id))
    .leftJoin(proceduresTable, eq(appointmentsTable.procedureId, proceduresTable.id))
    .where(eq(appointmentsTable.id, appointment.id));

  const [patientRecord] = await db.select().from(patientsTable).where(eq(patientsTable.id, patientId));
  if (patientRecord) {
    sendWhatsAppConfirmation({
      patientName: patientRecord.fullName,
      patientPhone: patientRecord.phone,
      professionalName: professional.name,
      procedureName: procedure.name,
      date,
      time: startTime,
    });
  }

  res.status(201).json(GetAppointmentResponse.parse(result));
});

router.get("/appointments/:id", async (req, res): Promise<void> => {
  const params = GetAppointmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [appointment] = await db
    .select(BASE_SELECT)
    .from(appointmentsTable)
    .leftJoin(professionalsTable, eq(appointmentsTable.professionalId, professionalsTable.id))
    .leftJoin(patientsTable, eq(appointmentsTable.patientId, patientsTable.id))
    .leftJoin(proceduresTable, eq(appointmentsTable.procedureId, proceduresTable.id))
    .where(eq(appointmentsTable.id, params.data.id));

  if (!appointment) {
    res.status(404).json({ error: "Appointment not found" });
    return;
  }

  res.json(GetAppointmentResponse.parse(appointment));
});

router.patch("/appointments/:id", async (req, res): Promise<void> => {
  const params = UpdateAppointmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateAppointmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = { ...parsed.data, updatedAt: new Date() };

  if (parsed.data.procedureId && parsed.data.startTime) {
    const [procedure] = await db.select().from(proceduresTable).where(eq(proceduresTable.id, parsed.data.procedureId));
    if (procedure) {
      const startMinutes = timeToMinutes(parsed.data.startTime);
      updateData.endTime = minutesToTime(startMinutes + procedure.durationMinutes);
    }
  }

  const [appointment] = await db
    .update(appointmentsTable)
    .set(updateData)
    .where(eq(appointmentsTable.id, params.data.id))
    .returning();

  if (!appointment) {
    res.status(404).json({ error: "Appointment not found" });
    return;
  }

  const [result] = await db
    .select(BASE_SELECT)
    .from(appointmentsTable)
    .leftJoin(professionalsTable, eq(appointmentsTable.professionalId, professionalsTable.id))
    .leftJoin(patientsTable, eq(appointmentsTable.patientId, patientsTable.id))
    .leftJoin(proceduresTable, eq(appointmentsTable.procedureId, proceduresTable.id))
    .where(eq(appointmentsTable.id, params.data.id));

  res.json(UpdateAppointmentResponse.parse(result));
});

router.patch("/appointments/:id/status", async (req, res): Promise<void> => {
  const params = UpdateAppointmentStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateAppointmentStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [appointment] = await db
    .update(appointmentsTable)
    .set({ status: parsed.data.status, updatedAt: new Date() })
    .where(eq(appointmentsTable.id, params.data.id))
    .returning();

  if (!appointment) {
    res.status(404).json({ error: "Appointment not found" });
    return;
  }

  const [result] = await db
    .select(BASE_SELECT)
    .from(appointmentsTable)
    .leftJoin(professionalsTable, eq(appointmentsTable.professionalId, professionalsTable.id))
    .leftJoin(patientsTable, eq(appointmentsTable.patientId, patientsTable.id))
    .leftJoin(proceduresTable, eq(appointmentsTable.procedureId, proceduresTable.id))
    .where(eq(appointmentsTable.id, params.data.id));

  if (parsed.data.status === "cancelled" && result.patientName) {
    const [patientRecord] = await db.select().from(patientsTable).where(eq(patientsTable.id, appointment.patientId));
    if (patientRecord) {
      sendCancellationNotification(patientRecord.fullName, patientRecord.phone, appointment.date, appointment.startTime);
    }
  }

  res.json(UpdateAppointmentStatusResponse.parse(result));
});

router.delete("/appointments/:id", async (req, res): Promise<void> => {
  const params = DeleteAppointmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [appointment] = await db.delete(appointmentsTable).where(eq(appointmentsTable.id, params.data.id)).returning();
  if (!appointment) {
    res.status(404).json({ error: "Appointment not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
