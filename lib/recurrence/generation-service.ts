import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { calculateOccurrenceDate, parseDateOnly } from "./recurrence-engine";
import type { GenerationResult, RecurringFrequency } from "@/types/recurring";

const MAX_ITERATIONS = 1200;
const DEFAULT_MAX_OCCURRENCES = 100;
type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

function isExpectedUniqueError(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") return false;
  const target = error.meta?.target;
  const parts = Array.isArray(target) ? target.map(String) : typeof target === "string" ? [target] : [];
  return (parts.includes("recurringTransactionId") && parts.includes("occurrenceDate")) || parts.includes("occurrenceId") || parts.includes("RecurringTransactionOccurrence_recurringTransactionId_occurrenceDate_key") || parts.includes("Transaction_occurrenceId_key");
}

function findNextRun(anchor: Date, frequency: RecurringFrequency, interval: number, refDate: Date, endDate: Date | null) {
  for (let index = 0; index < MAX_ITERATIONS; index++) {
    const candidate = calculateOccurrenceDate(anchor, frequency, interval, index);
    if (endDate && candidate > endDate) return null;
    if (candidate > refDate) return candidate;
  }
  return null;
}

async function processSchedule(tx: Tx, scheduleId: string, userId: string, refDate: Date, remaining: number) {
  await tx.$queryRaw`SELECT id FROM "RecurringTransaction" WHERE id = ${scheduleId} AND "userId" = ${userId} FOR UPDATE`;
  const schedule = await tx.recurringTransaction.findUnique({ where: { id: scheduleId } });
  if (!schedule || schedule.userId !== userId || schedule.status !== "ACTIVE" || schedule.nextRunAt > refDate) return { generated: [], resolved: 0 };
  const anchor = parseDateOnly(schedule.startDate);
  const endDate = schedule.endDate ? parseDateOnly(schedule.endDate) : null;
  const generated: GenerationResult["generatedTransactions"] = [];
  let resolved = 0;
  for (let index = 0; index < MAX_ITERATIONS && resolved < remaining; index++) {
    const occurrenceDate = calculateOccurrenceDate(anchor, schedule.frequency as RecurringFrequency, schedule.interval, index);
    if (endDate && occurrenceDate > endDate) break;
    if (occurrenceDate > refDate) break;
    const occurrence = await tx.recurringTransactionOccurrence.upsert({ where: { recurringTransactionId_occurrenceDate: { recurringTransactionId: schedule.id, occurrenceDate } }, update: {}, create: { recurringTransactionId: schedule.id, occurrenceDate, status: "PENDING" }, include: { transaction: true } });
    resolved++;
    if (occurrence.status !== "PENDING" || occurrence.transaction) continue;
    const transaction = await tx.transaction.create({ data: { userId, title: schedule.title, amount: schedule.amount, type: schedule.type.toLowerCase(), category: schedule.category, date: occurrenceDate, occurrenceId: occurrence.id } });
    await tx.recurringTransactionOccurrence.update({ where: { id: occurrence.id }, data: { status: "PROCESSED" } });
    generated.push({ id: transaction.id, title: transaction.title, amount: transaction.amount.toString(), date: transaction.date.toISOString().split("T")[0] });
  }
  // If the global budget was exhausted, leave nextRunAt unchanged so unprocessed
  // due dates remain eligible on the next invocation.
  if (resolved < remaining) {
    const nextRun = findNextRun(anchor, schedule.frequency as RecurringFrequency, schedule.interval, refDate, endDate);
    if (nextRun) await tx.recurringTransaction.update({ where: { id: schedule.id }, data: { nextRunAt: nextRun } });
    else if (endDate && refDate >= endDate) await tx.recurringTransaction.update({ where: { id: schedule.id }, data: { status: "CANCELLED" } });
  }
  return { generated, resolved };
}

export async function generateDueRecurringTransactionsForUser(userId: string, referenceDateStr: string = new Date().toISOString().split("T")[0], maxBatchSize: number = 50, maxTotalOccurrences: number = DEFAULT_MAX_OCCURRENCES): Promise<GenerationResult> {
  const refDate = parseDateOnly(referenceDateStr);
  const candidates = await prisma.recurringTransaction.findMany({ where: { userId, status: "ACTIVE", nextRunAt: { lte: refDate } }, select: { id: true }, take: maxBatchSize });
  const generatedTransactions: GenerationResult["generatedTransactions"] = [];
  let resolved = 0;
  for (const candidate of candidates) {
    if (resolved >= maxTotalOccurrences) break;
    try {
      const result = await prisma.$transaction((tx) => processSchedule(tx, candidate.id, userId, refDate, maxTotalOccurrences - resolved));
      resolved += result.resolved;
      generatedTransactions.push(...result.generated);
    } catch (error) {
      if (!isExpectedUniqueError(error)) console.error(`Failed to generate recurring schedule ${candidate.id}:`, error);
    }
  }
  return { generatedCount: generatedTransactions.length, generatedTransactions };
}
