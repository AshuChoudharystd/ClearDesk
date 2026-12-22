import { Router } from "express";
import { answerInvoiceQuestion } from "../services/chatAgent.js";

export const chatRouter = Router();

chatRouter.post("/", async (req, res, next) => {
  try {
    const { question } = req.body;

    if (typeof question !== "string" || !question.trim()) {
      return res.status(400).json({ error: "question must be a non-empty string." });
    }

    if (question.length > 2000) {
      return res.status(400).json({ error: "question must be 2,000 characters or fewer." });
    }

    const answer = await answerInvoiceQuestion(question.trim());
    return res.json({ answer });
  } catch (error) {
    return next(error);
  }
});
