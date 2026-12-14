"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  cancelRecurringSchedule,
  createRecurringSchedule,
  generateRecurringTransactions,
  getRecurringSchedules,
  getUpcomingRecurringPayments,
  pauseRecurringSchedule,
  resumeRecurringSchedule,
  updateRecurringSchedule,
} from "@/app/actions/recurring";
import type {
  RecurringFrequency,
  RecurringSchedule,
  RecurringStatus,
  RecurringType,
  UpcomingRecurringPayment,
} from "@/types/recurring";
import { CalendarClock, CircleAlert, LoaderCircle, Play, Plus, RefreshCw, X } from "lucide-react";

const frequencies: { value: RecurringFrequency; label: string }[] = [
  { value: "WEEKLY", label: "Weekly" },
  { value: "BIWEEKLY", label: "Every 2 weeks" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "YEARLY", label: "Yearly" },
];
const inputClass = "w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[#D46743] focus:ring-2 focus:ring-[#D46743]/20";

function todayDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function money(value: string, currency: string) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(value));
}

type FormState = {
  title: string;
  amount: string;
  type: RecurringType;
  category: string;
  frequency: RecurringFrequency;
  interval: string;
  startDate: string;
  endDate: string;
};

const initialForm = (): FormState => ({ title: "", amount: "", type: "EXPENSE", category: "", frequency: "MONTHLY", interval: "1", startDate: todayDate(), endDate: "" });

export default function RecurringManager({ currency }: { currency: string }) {
  const [schedules, setSchedules] = useState<RecurringSchedule[]>([]);
  const [upcoming, setUpcoming] = useState<UpcomingRecurringPayment[]>([]);
  const [status, setStatus] = useState<"ALL" | RecurringStatus>("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [form, setForm] = useState<FormState>(initialForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [listResult, upcomingResult] = await Promise.all([
        getRecurringSchedules({ page, pageSize: 10, ...(status === "ALL" ? {} : { status }) }),
        getUpcomingRecurringPayments({}),
      ]);
      if (!listResult.success) throw new Error(listResult.error);
      setSchedules(listResult.data.schedules);
      setTotalPages(listResult.data.pagination.totalPages);
      if (upcomingResult.success) setUpcoming(upcomingResult.data);
      else setUpcoming([]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load recurring schedules.");
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    queueMicrotask(() => { void refresh(); });
  }, [refresh]);

  function startEdit(schedule: RecurringSchedule) {
    setEditing(schedule.id);
    setForm({
      title: schedule.title,
      amount: schedule.amount,
      type: schedule.type,
      category: schedule.category,
      frequency: schedule.frequency,
      interval: String(schedule.interval),
      startDate: schedule.startDate,
      endDate: schedule.endDate ?? "",
    });
    setFormOpen(true);
    setError("");
    setMessage("");
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
    setForm(initialForm());
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setError(""); setMessage("");
    const payload = {
      title: form.title,
      amount: form.amount,
      type: form.type,
      category: form.category,
      frequency: form.frequency,
      interval: Number(form.interval),
      startDate: form.startDate,
      endDate: form.endDate || null,
    };
    try {
      const result = editing
        ? await updateRecurringSchedule({ id: editing, title: form.title, amount: form.amount, category: form.category, endDate: form.endDate || null })
        : await createRecurringSchedule(payload);
      if (!result.success) throw new Error(result.error);
      closeForm(); setMessage(editing ? "Schedule updated." : "Schedule created."); await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save this schedule.");
    } finally { setSaving(false); }
  }

  async function changeStatus(schedule: RecurringSchedule, action: "pause" | "resume" | "cancel") {
    if (action === "cancel" && !window.confirm(`Cancel “${schedule.title}”? Its history will be kept.`)) return;
    setWorkingId(schedule.id); setError(""); setMessage("");
    try {
      const result = action === "pause" ? await pauseRecurringSchedule({ id: schedule.id, status: schedule.status })
        : action === "resume" ? await resumeRecurringSchedule({ id: schedule.id, status: schedule.status })
          : await cancelRecurringSchedule({ id: schedule.id, status: schedule.status });
      if (!result.success) throw new Error(result.error);
      setMessage(`Schedule ${action === "cancel" ? "cancelled" : `${action}d`}.`); await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update this schedule."); }
    finally { setWorkingId(null); }
  }

  async function generateDue() {
    setGenerating(true); setError(""); setMessage("");
    try {
      const result = await generateRecurringTransactions({});
      if (!result.success) throw new Error(result.error);
      setMessage(result.data.generatedCount === 0 ? "No recurring transactions are due." : `${result.data.generatedCount} transaction${result.data.generatedCount === 1 ? "" : "s"} generated.`);
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to generate due transactions."); }
    finally { setGenerating(false); }
  }

  const field = (key: keyof FormState, value: string) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <section className="space-y-6" aria-labelledby="recurring-heading">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 id="recurring-heading" className="text-xl font-extrabold text-[var(--text-primary)]">Recurring transactions</h2><p className="mt-1 text-sm text-[var(--text-secondary)]">Manage schedules and generate transactions when they are due.</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setForm(initialForm()); setEditing(null); setFormOpen(true); setError(""); }} className="inline-flex items-center gap-2 rounded-xl bg-[#D46743] px-4 py-2.5 text-sm font-bold text-white"><Plus size={16} /> Add schedule</button>
          <button type="button" onClick={() => void generateDue()} disabled={generating} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-color)] px-4 py-2.5 text-sm font-bold text-[var(--text-primary)] disabled:opacity-50">{generating ? <LoaderCircle className="animate-spin" size={16} /> : <Play size={16} />} Generate due</button>
        </div>
      </header>

      {(error || message) && <div role={error ? "alert" : "status"} className={`rounded-xl border p-3 text-sm ${error ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"}`}>{error || message}</div>}

      {formOpen && <form onSubmit={submitForm} className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5">
        <div className="mb-4 flex items-center justify-between"><h3 className="font-bold text-[var(--text-primary)]">{editing ? "Edit schedule" : "New recurring schedule"}</h3><button type="button" onClick={closeForm} aria-label="Close schedule form" className="rounded-lg p-2 hover:bg-[var(--bg-secondary)]"><X size={18} /></button></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold text-[var(--text-secondary)]">Title<input required maxLength={100} value={form.title} onChange={(e) => field("title", e.target.value)} className={`${inputClass} mt-1`} /></label>
          <label className="text-xs font-semibold text-[var(--text-secondary)]">Amount<input required inputMode="decimal" pattern="(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?" value={form.amount} onChange={(e) => field("amount", e.target.value)} className={`${inputClass} mt-1`} /></label>
          <label className="text-xs font-semibold text-[var(--text-secondary)]">Type<select disabled={!!editing} value={form.type} onChange={(e) => field("type", e.target.value)} className={`${inputClass} mt-1`}><option value="EXPENSE">Expense</option><option value="INCOME">Income</option></select></label>
          <label className="text-xs font-semibold text-[var(--text-secondary)]">Category<input required maxLength={50} value={form.category} onChange={(e) => field("category", e.target.value)} className={`${inputClass} mt-1`} /></label>
          {!editing && <>
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Frequency<select value={form.frequency} onChange={(e) => field("frequency", e.target.value)} className={`${inputClass} mt-1`}>{frequencies.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Repeat every<input required type="number" min="1" max="365" value={form.interval} onChange={(e) => field("interval", e.target.value)} className={`${inputClass} mt-1`} /></label>
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Start date<input required type="date" value={form.startDate} onChange={(e) => field("startDate", e.target.value)} className={`${inputClass} mt-1`} /></label>
          </>}
          <label className="text-xs font-semibold text-[var(--text-secondary)]">End date (optional)<input type="date" min={form.startDate} value={form.endDate} onChange={(e) => field("endDate", e.target.value)} className={`${inputClass} mt-1`} /></label>
        </div>
        <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={closeForm} className="rounded-xl px-4 py-2 text-sm font-semibold text-[var(--text-secondary)]">Close</button><button disabled={saving} className="rounded-xl bg-[#D46743] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : editing ? "Save changes" : "Create schedule"}</button></div>
      </form>}

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] p-5"><div><h3 className="font-bold text-[var(--text-primary)]">Schedules</h3><p className="text-sm text-[var(--text-secondary)]">Past generated transactions remain in your ledger.</p></div><label className="text-xs font-semibold text-[var(--text-secondary)]">Status<select value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setPage(1); }} className={`${inputClass} mt-1 min-w-36`}><option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="PAUSED">Paused</option><option value="CANCELLED">Cancelled</option></select></label></div>
        {loading ? <div role="status" className="p-8 text-center text-sm text-[var(--text-secondary)]"><LoaderCircle className="mx-auto mb-2 animate-spin" />Loading schedules…</div> : schedules.length === 0 ? <div className="p-10 text-center"><CalendarClock className="mx-auto mb-3 text-[var(--text-muted)]" /><p className="font-semibold text-[var(--text-primary)]">No schedules found</p><p className="mt-1 text-sm text-[var(--text-secondary)]">Add a schedule to track repeating income or expenses.</p></div> : <div className="divide-y divide-[var(--border-color)]">{schedules.map((schedule) => <article key={schedule.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h4 className="font-bold text-[var(--text-primary)]">{schedule.title}</h4><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${schedule.status === "ACTIVE" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : schedule.status === "PAUSED" ? "bg-amber-500/10 text-amber-700 dark:text-amber-300" : "bg-[var(--bg-secondary)] text-[var(--text-secondary)]"}`}>{schedule.status.toLowerCase()}</span></div><p className="mt-1 text-sm text-[var(--text-secondary)]">{schedule.category} · {schedule.frequency.toLowerCase()} · Next {schedule.status === "ACTIVE" ? schedule.nextRunAt : "—"}</p><p className={`mt-1 font-semibold tabular-nums ${schedule.type === "INCOME" ? "text-emerald-600" : "text-[var(--text-primary)]"}`}>{schedule.type === "INCOME" ? "+" : "−"}{money(schedule.amount, currency)} <span className="text-xs font-medium text-[var(--text-muted)]">{schedule.type.toLowerCase()}</span></p></div><div className="flex flex-wrap gap-2">{schedule.status !== "CANCELLED" && <button type="button" onClick={() => startEdit(schedule)} className="rounded-lg border border-[var(--border-color)] px-3 py-2 text-xs font-bold text-[var(--text-primary)]">Edit</button>}{schedule.status === "ACTIVE" && <button type="button" disabled={workingId === schedule.id} onClick={() => void changeStatus(schedule, "pause")} className="rounded-lg border border-[var(--border-color)] px-3 py-2 text-xs font-bold text-[var(--text-primary)]">Pause</button>}{schedule.status === "PAUSED" && <button type="button" disabled={workingId === schedule.id} onClick={() => void changeStatus(schedule, "resume")} className="rounded-lg border border-[var(--border-color)] px-3 py-2 text-xs font-bold text-[var(--text-primary)]">Resume</button>}{schedule.status !== "CANCELLED" && <button type="button" disabled={workingId === schedule.id} onClick={() => void changeStatus(schedule, "cancel")} className="rounded-lg border border-red-500/30 px-3 py-2 text-xs font-bold text-red-700 dark:text-red-300">Cancel</button>}</div></article>)}</div>}
        <div className="flex items-center justify-between border-t border-[var(--border-color)] p-4"><span className="text-sm text-[var(--text-secondary)]">Page {page} of {totalPages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm disabled:opacity-40">Next</button></div></div>
      </div>

      <section className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5" aria-labelledby="upcoming-recurring-heading"><div className="mb-4 flex items-center justify-between"><div><h3 id="upcoming-recurring-heading" className="font-bold text-[var(--text-primary)]">Upcoming, next 90 days</h3><p className="text-sm text-[var(--text-secondary)]">Expected schedule dates; not yet recorded transactions.</p></div><button type="button" aria-label="Refresh recurring schedule data" onClick={() => void refresh()} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"><RefreshCw size={16} /></button></div>{upcoming.length === 0 ? <p className="py-5 text-center text-sm text-[var(--text-secondary)]">No upcoming schedule dates.</p> : <ul className="divide-y divide-[var(--border-color)]">{upcoming.slice(0, 12).map((item, index) => <li key={`${item.id}-${item.dueDate}-${index}`} className="flex items-center justify-between gap-3 py-3"><div><p className="font-semibold text-[var(--text-primary)]">{item.title}</p><p className="text-xs text-[var(--text-secondary)]">{item.category} · {item.dueDate}</p></div><span className="whitespace-nowrap text-sm font-bold tabular-nums">{item.type === "INCOME" ? "+" : "−"}{money(item.amount, currency)}</span></li>)}</ul>}</section>
      <p className="flex items-start gap-2 text-xs text-[var(--text-secondary)]"><CircleAlert size={15} className="mt-0.5 shrink-0" />Generation runs only when requested. Forecasts show expected activity; they are not bank balances or actual transactions.</p>
    </section>
  );
}
