import { Router, type IRouter } from "express";
import healthRouter from "./health";
import professionalsRouter from "./professionals";
import patientsRouter from "./patients";
import proceduresRouter from "./procedures";
import appointmentsRouter from "./appointments";
import blocksRouter from "./blocks";
import financialRouter from "./financial";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(professionalsRouter);
router.use(patientsRouter);
router.use(proceduresRouter);
router.use(appointmentsRouter);
router.use(blocksRouter);
router.use(financialRouter);
router.use(dashboardRouter);

export default router;
