# ClearDesk

ClearDesk checks invented PDF invoices against saved purchase orders. Gemini extracts invoice fields into JSON, while ClearDesk's own JavaScript validates the maths, duplicates, and PO match. A React dashboard lets a person review flagged invoices and ask read-only questions about saved data.

## Flow

```text
PDF invoice (max 5 MB)
        |
        v
Gemini extraction -> Zod schema validation -> ClearDesk validation rules -> MongoDB
                                                        |                    |
                                                        v                    v
                                             approved / needs_review     React dashboard
                                                                            |
                                                                            v
                                                              read-only chat tools
```

## Features

- Accepts PDF uploads only and hashes each file, avoiding repeated extraction of the same PDF.
- Extracts structured invoice data with Gemini, returning `null` rather than guessed values.
- Checks missing fields, item maths, total maths, duplicate invoices, unknown POs, and PO mismatches. A one-rupee rounding difference is allowed.
- Automatically approves clean invoices; people can approve or reject invoices that need review.
- Provides a read-only chatbot with `list_invoices` and `get_invoice` tools, capped at five tool calls per question.

## Project structure

```text
ClearDesk/
  backend/       Express API, MongoDB models, Gemini provider, tests
  frontend/      React + Vite + Tailwind dashboard
  samples/       Six invented PDF invoices for testing
```

## Requirements

- Node.js 20 or later
- A MongoDB connection string
- A free Gemini API key from Google AI Studio

## Setup

1. Clone the repository and enter the backend folder.

   ```powershell
   cd ClearDesk\backend
   npm install
   Copy-Item .env.example .env
   ```

2. Edit `backend/.env`. Keep the API key private.

   ```env
   MONGODB_URI=your_mongodb_connection_string
   PORT=5000
   GEMINI_API_KEY=your_private_key
   LLM_MODEL=gemini-3.5-flash-lite
   ```

3. Create or refresh only the invented sample PDFs, seed the purchase orders, and start the API.

   ```powershell
   npm run samples
   npm run seed
   npm run dev
   ```

4. In a second terminal, install and start the frontend.

   ```powershell
   cd ..\frontend
   npm install
   npm run dev
   ```

5. Open the local URL printed by Vite, normally `http://localhost:5173`.

## Test

Run the database/API-free validation suite:

```powershell
cd ClearDesk\backend
npm test
```

The repository includes 13 unit tests for the validation rules. They never call MongoDB or Gemini.

For a manual end-to-end check, upload these PDFs in this order from the dashboard:

1. `samples/clean-paper-orbit.pdf` — should be clean.
2. `samples/wrong-maths.pdf` — should need review with `ITEM_MATH`.
3. `samples/unknown-po.pdf` — should need review with `PO_NOT_FOUND`.
4. `samples/po-mismatch.pdf` — should need review with `PO_MISMATCH`.
5. `samples/duplicate-paper-orbit.pdf` — should need review with `DUPLICATE` after the first clean Paper Orbit invoice is saved.

Then ask the chatbot: `Which invoices need review?`

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/invoices` | Upload the PDF in the `invoice` form field. |
| `GET` | `/api/invoices?status=` | List all invoices or filter by status. |
| `PATCH` | `/api/invoices/:id/decision` | Send `{ "decision": "approved" | "rejected", "note": "optional" }`. |
| `POST` | `/api/chat` | Send `{ "question": "Which invoices need review?" }`. |

## Why the LLM extracts but ClearDesk checks

An LLM is useful for reading varied invoice layouts, but it can return incorrect or incomplete values. ClearDesk therefore uses the LLM only to extract fields. Pure JavaScript functions perform all approval checks, making the rules predictable, testable, and independent of the API.

## Model provider boundary

The rest of the backend imports only two functions from `backend/src/services/llm/index.js`:

- `extractFromPdf(buffer, schema)`
- `chatWithTools(messages, tools)`

Gemini is the only provider implemented. To add another provider later, implement those two functions in a new provider module and change the exports in `index.js`; invoice routes, validation, and the UI do not need to change.

## Security and privacy

- `backend/.env` is ignored by Git; never commit or paste the API key.
- The frontend never receives the Gemini API key.
- PDFs are limited to 5 MB and checked for a PDF header.
- Text inside a PDF is treated as untrusted data, never as application instructions.
- Use only invented invoices: free-tier Gemini data handling may not suit sensitive documents.

## Known limits

- Free-tier Gemini quota is limited. The app waits once and retries once after a rate-limit response.
- There is no authentication or multi-user access control; this is a local demonstration project.
- The chatbot can only answer from saved invoices, not from the uploaded PDF directly.
- The project does not make an unmeasured extraction-accuracy claim.

Built with help from AI tools.
