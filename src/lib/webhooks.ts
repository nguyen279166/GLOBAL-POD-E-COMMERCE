import { Prisma, type WebhookSource } from "@prisma/client";
import { db } from "@/lib/db";

export async function processWebhook<T>(source: WebhookSource, id: string, type: string, payload: Prisma.InputJsonObject, apply: (tx: Prisma.TransactionClient) => Promise<T>) {
  // The unique log insert and state changes are committed together; a failed attempt can be retried.
  const eventId = `${source}:${id}`;
  try {
    return await db().$transaction(async (tx) => {
      await tx.webhookLog.create({ data: { source, eventId, eventType: type, payload } });
      const result = await apply(tx);
      await tx.webhookLog.update({ where: { eventId }, data: { processed: true } });
      return result;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && await db().webhookLog.findUnique({ where: { eventId } })) return null;
    throw error;
  }
}
