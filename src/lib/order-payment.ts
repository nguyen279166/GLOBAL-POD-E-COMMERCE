import { Prisma } from "@prisma/client";
import { after } from "next/server";
import { env } from "@/lib/env";
import { sendOrderEmail } from "@/services/email.service";
import { submitOrderToPOD } from "@/services/pod.service";

type Proof = { id: string; amount: { currency_code: string; value: string } };

export async function markPaid(tx: Prisma.TransactionClient, paypalOrderId: string, proof: Proof, isDemo: boolean) {
  const order = await tx.order.findUnique({ where: { paypalOrderId } });
  if (!order || order.isDemo !== isDemo) return null;
  if (proof.amount.currency_code !== "USD" || !order.totalUsd.equals(proof.amount.value)) throw new Error("Capture amount or currency mismatch.");
  const result = await tx.order.updateMany({ where: { id: order.id, paymentStatus: "PENDING" }, data: { paymentStatus: "PAID", paypalCaptureId: proof.id, ...(!isDemo && env().PAYPAL_MODE === "live" && { livePaidAt: new Date() }) } });
  if (result.count) return { order, newlyPaid: true };
  const current = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
  return current.paymentStatus === "PAID" && current.paypalCaptureId === proof.id ? { order: current, newlyPaid: false } : null;
}

export function afterPayment(orderId: string) {
  after(async () => {
    const results = await Promise.allSettled([submitOrderToPOD(orderId), sendOrderEmail(orderId, "confirmation")]);
    for (const result of results) if (result.status === "rejected") console.error("Post-payment task failed", orderId, result.reason instanceof Error ? result.reason.message : "Unknown error");
  });
}
