import { Router, type IRouter } from "express";
import { eq, ilike, or } from "drizzle-orm";
import { db, patientsTable, appointmentsTable, professionalsTable, proceduresTable, financialRecordsTable } from "@workspace/db";
import {
  ListPatientsResponse,
  CreatePatientBody,
  GetPatientParams,
  GetPatientResponse,
  UpdatePatientParams,
  UpdatePatientBody,
  UpdatePatientResponse,
  DeletePatientParams,
  GetPatientHistoryParams,
  GetPatientHistoryResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/patients", async (req, res): Promise<void> => {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  let patients;
  if (search) {
    patients = await db
      .select()
      .from(patientsTable)
      .where(
        or(
          ilike(patientsTable.fullName, `%${search}%`),
          ilike(patientsTable.phone, `%${search}%`),
        )
      )
      .orderBy(patientsTable.fullName);
  } else {
    patients = await db.select().from(patientsTable).orderBy(patientsTable.fullName);
  }
  res.json(ListPatientsResponse.parse(patients));
});

router.post("/patients", async (req, res): Promise<void> => {
  const parsed = CreatePatientBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [patient] = await db.insert(patientsTable).values(parsed.data).returning();
  res.status(201).json(GetPatientResponse.parse(patient));
});

router.get("/patients/:id", async (req, res): Promise<void> => {
  const params = GetPatientParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [patient] = await db.select().from(patientsTable).where(eq(patientsTable.id, params.data.id));
  if (!patient) {
    res.status(404).json({ error: "Patient not found" });
    return;
  }
  res.json(GetPatientResponse.parse(patient));
});

router.patch("/patients/:id", async (req, res): Promise<void> => {
  const params = UpdatePatientParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdatePatientBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [patient] = await db
    .update(patientsTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(patientsTable.id, params.data.id))
    .returning();
  if (!patient) {
    res.status(404).json({ error: "Patient not found" });
    return;
  }
  res.json(UpdatePatientResponse.parse(patient));
});

router.delete("/patients/:id", async (req, res): Promise<void> => {
  const params = DeletePatientParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [patient] = await db.delete(patientsTable).where(eq(patientsTable.id, params.data.id)).returning();
  if (!patient) {
    res.status(404).json({ error: "Patient not found" });
    return;
  }
  res.sendStatus(204);
});

router.get("/patients/:id/history", async (req, res): Promise<void> => {
  const params = GetPatientHistoryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [patient] = await db.select().from(patientsTable).where(eq(patientsTable.id, params.data.id));
  if (!patient) {
    res.status(404).json({ error: "Patient not found" });
    return;
  }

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
    .where(eq(appointmentsTable.patientId, params.data.id))
    .orderBy(appointmentsTable.date);

  const financialRecords = await db
    .select()
    .from(financialRecordsTable)
    .where(
      eq(financialRecordsTable.appointmentId,
        appointments.length > 0 ? appointments[0].id : -1
      )
    );

  const totalPaid = financialRecords
    .filter(r => r.paymentStatus === "paid")
    .reduce((sum, r) => sum + r.amount, 0);

  const response = GetPatientHistoryResponse.parse({
    patient,
    appointments,
    totalAppointments: appointments.length,
    totalPaid,
  });

  res.json(response);
});

export default router;
