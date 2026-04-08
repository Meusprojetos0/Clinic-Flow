import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, proceduresTable } from "@workspace/db";
import {
  ListProceduresResponse,
  CreateProcedureBody,
  GetProcedureParams,
  GetProcedureResponse,
  UpdateProcedureParams,
  UpdateProcedureBody,
  UpdateProcedureResponse,
  DeleteProcedureParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/procedures", async (_req, res): Promise<void> => {
  const procedures = await db.select().from(proceduresTable).orderBy(proceduresTable.name);
  res.json(ListProceduresResponse.parse(procedures));
});

router.post("/procedures", async (req, res): Promise<void> => {
  const parsed = CreateProcedureBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [procedure] = await db.insert(proceduresTable).values(parsed.data).returning();
  res.status(201).json(GetProcedureResponse.parse(procedure));
});

router.get("/procedures/:id", async (req, res): Promise<void> => {
  const params = GetProcedureParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [procedure] = await db.select().from(proceduresTable).where(eq(proceduresTable.id, params.data.id));
  if (!procedure) {
    res.status(404).json({ error: "Procedure not found" });
    return;
  }
  res.json(GetProcedureResponse.parse(procedure));
});

router.patch("/procedures/:id", async (req, res): Promise<void> => {
  const params = UpdateProcedureParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateProcedureBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [procedure] = await db
    .update(proceduresTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(proceduresTable.id, params.data.id))
    .returning();
  if (!procedure) {
    res.status(404).json({ error: "Procedure not found" });
    return;
  }
  res.json(UpdateProcedureResponse.parse(procedure));
});

router.delete("/procedures/:id", async (req, res): Promise<void> => {
  const params = DeleteProcedureParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [procedure] = await db.delete(proceduresTable).where(eq(proceduresTable.id, params.data.id)).returning();
  if (!procedure) {
    res.status(404).json({ error: "Procedure not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
