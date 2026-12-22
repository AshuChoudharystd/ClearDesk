import { Invoice } from "../models/Invoice.js";
import { chatWithTools } from "./llm/index.js";

const MAX_TOOL_CALLS = 5;
const ALLOWED_STATUSES = ["approved", "needs_review", "rejected"];

const tools = [
  {
    name: "list_invoices",
    description: "Lists saved invoices. Use it to answer questions about groups of invoices.",
    parameters: {
      type: "object",
      properties: {
        status: { type: "string", enum: ALLOWED_STATUSES, description: "Optional invoice status filter." },
        vendor: { type: "string", description: "Optional exact or partial vendor name filter." },
        minTotal: { type: "number", description: "Optional minimum invoice total in rupees." },
        maxTotal: { type: "number", description: "Optional maximum invoice total in rupees." }
      }
    }
  },
  {
    name: "get_invoice",
    description: "Gets one saved invoice by its invoice number.",
    parameters: {
      type: "object",
      properties: {
        invoiceNumber: { type: "string", description: "The invoice number to look up." }
      },
      required: ["invoiceNumber"]
    }
  }
];

function escapeRegularExpression(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toPublicInvoice(invoice) {
  return {
    invoiceNumber: invoice.invoiceNumber,
    vendor: invoice.vendor,
    date: invoice.date,
    poNumber: invoice.poNumber,
    subtotal: invoice.subtotal,
    tax: invoice.tax,
    total: invoice.total,
    status: invoice.status,
    issues: invoice.issues,
    createdAt: invoice.createdAt
  };
}

async function listInvoices(filters = {}) {
  const query = {};

  if (ALLOWED_STATUSES.includes(filters.status)) query.status = filters.status;
  if (typeof filters.vendor === "string" && filters.vendor.trim()) {
    query.vendor = { $regex: escapeRegularExpression(filters.vendor.trim()), $options: "i" };
  }
  if (typeof filters.minTotal === "number" || typeof filters.maxTotal === "number") {
    query.total = {};
    if (typeof filters.minTotal === "number") query.total.$gte = filters.minTotal;
    if (typeof filters.maxTotal === "number") query.total.$lte = filters.maxTotal;
  }

  const invoices = await Invoice.find(query).sort({ createdAt: -1 }).limit(50).lean();
  return invoices.map(toPublicInvoice);
}

async function getInvoice({ invoiceNumber } = {}) {
  if (typeof invoiceNumber !== "string" || !invoiceNumber.trim()) return null;
  const invoice = await Invoice.findOne({ invoiceNumber: invoiceNumber.trim() }).lean();
  return invoice ? toPublicInvoice(invoice) : null;
}

async function executeTool(name, args) {
  if (name === "list_invoices") return listInvoices(args);
  if (name === "get_invoice") return getInvoice(args);
  return { error: "This tool is not available." };
}

export async function answerInvoiceQuestion(question) {
  const instructions = [
    "You are ClearDesk's invoice assistant.",
    "Answer only from the results returned by the read-only invoice tools.",
    "Never approve, reject, modify, or claim to modify an invoice.",
    "If the tools do not contain the answer, say that you do not have that information.",
    "Keep the final answer concise.",
    `User question: ${question}`
  ].join(" ");

  const messages = [{ role: "user", parts: [{ text: instructions }] }];
  let toolCallCount = 0;

  while (toolCallCount < MAX_TOOL_CALLS) {
    const response = await chatWithTools(messages, tools);

    if (response.functionCalls.length === 0) {
      return response.text || "I could not find an answer in the saved invoice data.";
    }

    if (toolCallCount + response.functionCalls.length > MAX_TOOL_CALLS) {
      return "I could not complete that question within the five-tool-call limit.";
    }

    toolCallCount += response.functionCalls.length;
    const functionResponseParts = await Promise.all(
      response.functionCalls.map(async (call) => ({
        functionResponse: {
          id: call.id,
          name: call.name,
          response: { result: await executeTool(call.name, call.args) }
        }
      }))
    );

    if (!response.modelContent) {
      return "I could not complete that question because the model returned an incomplete tool request.";
    }

    messages.push(response.modelContent);
    messages.push({ role: "user", parts: functionResponseParts });
  }

  return "I could not complete that question within the five-tool-call limit.";
}
