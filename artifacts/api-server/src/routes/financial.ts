import { Router, type IRouter } from "express";
import { eq, and, gte, lte } from "drizzle-orm";
import { db, financialRecordsTable, appointmentsTable, patientsTable, proceduresTable, professionalsTable } from "@workspace/db";
import {
  ListFinancialRecordsResponse,
  ListFinancialRecordsQueryParams,
  UpdateFinancialRecordParams,
  UpdateFinancialRecordBody,
  UpdateFinancialRecordResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

const BASE_SELECT = {
  id: financialRecordsTable.id,
  appointmentId: financialRecordsTable.appointmentId,
  amount: financialRecordsTable.amount,
  paymentStatus: financialRecordsTable.paymentStatus,
  paymentDate: financialRecordsTable.paymentDate,
  patientName: patientsTable.fullName,
  procedureName: proceduresTable.name,
  professionalName: professionalsTable.name,
  appointmentDate: appointmentsTable.date,
  createdAt: financialRecordsTable.createdAt,
  updatedAt: financialRecordsTable.updatedAt,
};

router.get("/financial/records", async (req, res): Promise<void> => {
  const queryParams = ListFinancialRecordsQueryParams.safeParse(req.query);

  const conditions = [];
  if (queryParams.success) {
    const { paymentStatus } = queryParams.data;
    if (paymentStatus) conditions.push(eq(financialRecordsTable.paymentStatus, paymentStatus));
  }

  const query = db
    .select(BASE_SELECT)
    .from(financialRecordsTable)
    .leftJoin(appointmentsTable, eq(financialRecordsTable.appointmentId, appointmentsTable.id))
    .leftJoin(patientsTable, eq(appointmentsTable.patientId, patientsTable.id))
    .leftJoin(proceduresTable, eq(appointmentsTable.procedureId, proceduresTable.id))
    .leftJoin(professionalsTable, eq(appointmentsTable.professionalId, professionalsTable.id));

  const records = conditions.length > 0
    ? await query.where(and(...conditions)).orderBy(financialRecordsTable.createdAt)
    : await query.orderBy(financialRecordsTable.createdAt);

  res.json(ListFinancialRecordsResponse.parse(records));
});

router.patch("/financial/records/:id", async (req, res): Promise<void> => {
  const params = UpdateFinancialRecordParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateFinancialRecordBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [record] = await db
    .update(financialRecordsTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(financialRecordsTable.id, params.data.id))
    .returning();

  if (!record) {
    res.status(404).json({ error: "Financial record not found" });
    return;
  }

  const [result] = await db
    .select(BASE_SELECT)
    .from(financialRecordsTable)
    .leftJoin(appointmentsTable, eq(financialRecordsTable.appointmentId, appointmentsTable.id))
    .leftJoin(patientsTable, eq(appointmentsTable.patientId, patientsTable.id))
    .leftJoin(proceduresTable, eq(appointmentsTable.procedureId, proceduresTable.id))
    .leftJoin(professionalsTable, eq(appointmentsTable.professionalId, professionalsTable.id))
    .where(eq(financialRecordsTable.id, params.data.id));

  res.json(UpdateFinancialRecordResponse.parse(result));
});

export default router;
