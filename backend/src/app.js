import express from "express";
import { chatRouter } from "./routes/chat.js";
import { invoicesRouter } from "./routes/invoices.js";

export const app = express();

app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/invoices", invoicesRouter);
app.use("/api/chat", chatRouter);

app.use((error, req, res, next) => {
  if (error.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ error: "PDF files must be 5 MB or smaller." });
  }

  if (error.statusCode) {
    return res.status(error.statusCode).json({ error: error.message });
  }

  console.error(error);
  return res.status(500).json({ error: "An unexpected server error occurred." });
});
