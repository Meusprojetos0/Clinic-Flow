import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, blocksTable } from "@workspace/db";
import {
  ListBlocksResponse,
  ListBlocksQueryParams,
  CreateBlockBody,
  DeleteBlockParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/blocks", async (req, res): Promise<void> => {
  const queryParams = ListBlocksQueryParams.safeParse(req.query);

  const conditions = [];
  if (queryParams.success) {
    const { professionalId, date } = queryParams.data;
    if (professionalId) conditions.push(eq(blocksTable.professionalId, professionalId));
    if (date) conditions.push(eq(blocksTable.date, date));
  }

  const blocks = conditions.length > 0
    ? await db.select().from(blocksTable).where(and(...conditions)).orderBy(blocksTable.startTime)
    : await db.select().from(blocksTable).orderBy(blocksTable.date, blocksTable.startTime);

  res.json(ListBlocksResponse.parse(blocks));
});

router.post("/blocks", async (req, res): Promise<void> => {
  const parsed = CreateBlockBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [block] = await db.insert(blocksTable).values(parsed.data).returning();
  res.status(201).json(block);
});

router.delete("/blocks/:id", async (req, res): Promise<void> => {
  const params = DeleteBlockParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [block] = await db.delete(blocksTable).where(eq(blocksTable.id, params.data.id)).returning();
  if (!block) {
    res.status(404).json({ error: "Block not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
