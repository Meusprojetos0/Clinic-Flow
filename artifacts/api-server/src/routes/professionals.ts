import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, professionalsTable } from "@workspace/db";
import {
  ListProfessionalsResponse,
  CreateProfessionalBody,
  GetProfessionalParams,
  GetProfessionalResponse,
  UpdateProfessionalParams,
  UpdateProfessionalBody,
  UpdateProfessionalResponse,
  DeleteProfessionalParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/professionals", async (_req, res): Promise<void> => {
  const professionals = await db.select().from(professionalsTable).orderBy(professionalsTable.name);
  res.json(ListProfessionalsResponse.parse(professionals));
});

router.post("/professionals", async (req, res): Promise<void> => {
  const parsed = CreateProfessionalBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [professional] = await db.insert(professionalsTable).values(parsed.data).returning();
  res.status(201).json(GetProfessionalResponse.parse(professional));
});

router.get("/professionals/:id", async (req, res): Promise<void> => {
  const params = GetProfessionalParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [professional] = await db.select().from(professionalsTable).where(eq(professionalsTable.id, params.data.id));
  if (!professional) {
    res.status(404).json({ error: "Professional not found" });
    return;
  }
  res.json(GetProfessionalResponse.parse(professional));
});

router.patch("/professionals/:id", async (req, res): Promise<void> => {
  const params = UpdateProfessionalParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateProfessionalBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [professional] = await db
    .update(professionalsTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(professionalsTable.id, params.data.id))
    .returning();
  if (!professional) {
    res.status(404).json({ error: "Professional not found" });
    return;
  }
  res.json(UpdateProfessionalResponse.parse(professional));
});

router.delete("/professionals/:id", async (req, res): Promise<void> => {
  const params = DeleteProfessionalParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [professional] = await db.delete(professionalsTable).where(eq(professionalsTable.id, params.data.id)).returning();
  if (!professional) {
    res.status(404).json({ error: "Professional not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
