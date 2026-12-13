import { Router } from "express";
import { sendSuccess } from "../utils/response.js";

const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  sendSuccess(res, { status: "ok" });
});

export default healthRouter;
