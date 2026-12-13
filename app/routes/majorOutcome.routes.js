import { Router } from "express";
import majorOutcomeController from "../controllers/majorOutcome.controller.js";
import authenticate from "../authorization/authorization.js";

const router = Router();

router.post("/", [authenticate], majorOutcomeController.create);
router.get("/", [authenticate], majorOutcomeController.findAll);
router.get(
  "/major/:majorId",
  [authenticate],
  majorOutcomeController.findAllforMajor
);
router.get(
  "/department/:departmentId",
  [authenticate],
  majorOutcomeController.findAllforDepartment
);
router.get("/:id", [authenticate], majorOutcomeController.findOne);
router.put("/:id", [authenticate], majorOutcomeController.update);
router.delete("/:id", [authenticate], majorOutcomeController.delete);

export default router;
