import { useEffect, useState } from "react";

const STATUS_OPTIONS = ["all", "approved", "needs_review", "rejected"];

function formatRupees(value) {
  if (typeof value !== "number") return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(value);
}

function statusClass(status) {
  return {
    approved: "bg-emerald-100 text-emerald-800",
    needs_review: "bg-amber-100 text-amber-800",
    rejected: "bg-rose-100 text-rose-800"
  }[status] ?? "bg-slate-100 text-slate-700";
}

async function apiRequest(path, options) {
  const response = await fetch(path, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error ?? "The request failed.");
  }

  return data;
}

export default function App() {
  const [invoices, setInvoices] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [decisionId, setDecisionId] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function loadInvoices(filter = statusFilter, signal) {
    setIsLoading(true);
    setError("");

    try {
      const query = filter === "all" ? "" : `?status=${encodeURIComponent(filter)}`;
      const data = await apiRequest(`/api/invoices${query}`, { signal });
      setInvoices(data.invoices);
    } catch (requestError) {
      if (requestError.name !== "AbortError") {
        setError(requestError.message);
      }
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    loadInvoices(statusFilter, controller.signal);
    return () => controller.abort();
  }, [statusFilter]);

  async function handleUpload(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("invoice");

    if (!(file instanceof File) || file.size === 0) {
      setError("Choose a PDF invoice first.");
      return;
    }

    setIsUploading(true);
    setError("");
    setNotice("");

    try {
      const data = await apiRequest("/api/invoices", {
        method: "POST",
        body: new FormData(form)
      });
      setNotice(data.cached ? data.message : "Invoice uploaded and checked successfully.");
      form.reset();
      await loadInvoices();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsUploading(false);
    }
  }

  async function makeDecision(invoice, decision) {
    const note = window.prompt(`Optional note for ${decision}:`, "");
    if (note === null) return;

    setDecisionId(invoice._id);
    setError("");
    setNotice("");

    try {
      await apiRequest(`/api/invoices/${invoice._id}/decision`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, note })
      });
      setNotice(`Invoice ${invoice.invoiceNumber ?? ""} was ${decision}.`);
      await loadInvoices();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setDecisionId(null);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-widest text-blue-700">Invoice checking assistant</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-950">ClearDesk</h1>
        <p className="mt-2 max-w-2xl text-slate-600">Upload invented PDF invoices, review code-generated checks, and make the final decision.</p>
      </header>

      <section aria-labelledby="upload-heading" className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 id="upload-heading" className="text-xl font-semibold">Upload invoice</h2>
        <form onSubmit={handleUpload} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="sr-only" htmlFor="invoice">PDF invoice</label>
          <input
            id="invoice"
            name="invoice"
            type="file"
            accept="application/pdf,.pdf"
            required
            className="block w-full rounded-md border border-slate-300 bg-white p-2 text-sm file:mr-4 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-medium file:text-slate-800 hover:file:bg-slate-200"
          />
          <button
            type="submit"
            disabled={isUploading}
            className="rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isUploading ? "Checking…" : "Upload and check"}
          </button>
        </form>
        <p className="mt-3 text-sm text-slate-500">PDF only, maximum 5 MB. Use invented invoice data only.</p>
      </section>

      {notice && <p role="status" className="mt-5 rounded-md bg-emerald-50 px-4 py-3 text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="mt-5 rounded-md bg-rose-50 px-4 py-3 text-rose-800">{error}</p>}

      <section aria-labelledby="invoices-heading" className="mt-8 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="invoices-heading" className="text-xl font-semibold">Invoices</h2>
            <p className="text-sm text-slate-600">Clean invoices are approved automatically; flagged ones require a person.</p>
          </div>
          <label className="text-sm font-medium text-slate-700" htmlFor="status-filter">
            Status
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="ml-2 rounded-md border border-slate-300 bg-white px-3 py-2"
            >
              {STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status.replace("_", " ")}</option>)}
            </select>
          </label>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-3 font-semibold">Invoice</th>
                <th className="px-3 py-3 font-semibold">Vendor</th>
                <th className="px-3 py-3 font-semibold">PO</th>
                <th className="px-3 py-3 font-semibold">Total</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-3 py-3 font-semibold">Issues</th>
                <th className="px-3 py-3 font-semibold">Decision</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan="7" className="px-3 py-8 text-center text-slate-500">Loading invoices…</td></tr>}
              {!isLoading && invoices.length === 0 && <tr><td colSpan="7" className="px-3 py-8 text-center text-slate-500">No invoices found.</td></tr>}
              {!isLoading && invoices.map((invoice) => (
                <tr key={invoice._id} className="border-b border-slate-100 align-top">
                  <td className="px-3 py-4 font-medium">{invoice.invoiceNumber ?? "Missing"}</td>
                  <td className="px-3 py-4">{invoice.vendor ?? "Missing"}</td>
                  <td className="px-3 py-4">{invoice.poNumber ?? "Missing"}</td>
                  <td className="px-3 py-4">{formatRupees(invoice.total)}</td>
                  <td className="px-3 py-4"><span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${statusClass(invoice.status)}`}>{invoice.status.replace("_", " ")}</span></td>
                  <td className="max-w-xs px-3 py-4 text-slate-600">
                    {invoice.issues.length === 0 ? "—" : (
                      <ul className="space-y-1">
                        {invoice.issues.map((issue) => <li key={`${invoice._id}-${issue.code}`}><span className="font-semibold">{issue.code}:</span> {issue.message}</li>)}
                      </ul>
                    )}
                  </td>
                  <td className="px-3 py-4">
                    {invoice.status === "needs_review" ? (
                      <div className="flex gap-2">
                        <button type="button" disabled={decisionId === invoice._id} onClick={() => makeDecision(invoice, "approved")} className="rounded bg-emerald-700 px-2 py-1 text-xs font-semibold text-white hover:bg-emerald-800 disabled:bg-slate-400">Approve</button>
                        <button type="button" disabled={decisionId === invoice._id} onClick={() => makeDecision(invoice, "rejected")} className="rounded bg-rose-700 px-2 py-1 text-xs font-semibold text-white hover:bg-rose-800 disabled:bg-slate-400">Reject</button>
                      </div>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
