import { Router, type IRouter } from "express";
import healthRouter from "./health";
import placesRouter from "./places";
import outingsRouter from "./outings";

const router: IRouter = Router();

router.use(healthRouter);
router.use(placesRouter);
router.use(outingsRouter);

export default router;
