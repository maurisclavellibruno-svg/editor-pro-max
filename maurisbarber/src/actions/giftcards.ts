"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { saveUploadedFile } from "@/lib/storage";
import { chargeGiftCardSchema, issueGiftCardSchema } from "@/schemas/giftcard";

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session) throw new Error("No autorizado");
}

function generateCode(): string {
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `MB-${random}`;
}

export async function issueGiftCard(input: unknown) {
  await requireAdmin();
  const data = issueGiftCardSchema.parse(input);

  const customer = await prisma.customer.findUnique({ where: { phone: data.buyerPhone } });

  const code = generateCode();

  const giftCard = await prisma.giftCard.create({
    data: {
      code,
      initialAmount: data.amount,
      remainingAmount: data.amount,
      customerId: customer?.id ?? null,
      buyerName: data.buyerName,
      buyerDocument: data.buyerDocument,
      buyerPhone: data.buyerPhone,
      expiresAt: data.expiresAt ? new Date(data.expiresAt + "T23:59:59") : null,
      transactions: {
        create: { type: "ISSUE", amount: data.amount, note: "Gift card emitida" },
      },
    },
  });
  // The gift card's value is collected up front.
  await prisma.transaction.create({
    data: {
      type: "INCOME",
      amount: data.amount,
      description: `Gift card emitida (${code})`,
      date: new Date(),
    },
  });

  revalidatePath("/admin/giftcards");
  revalidatePath("/admin/estadisticas");
  return { code, id: giftCard.id };
}

export async function deactivateGiftCard(id: string) {
  await requireAdmin();
  await prisma.giftCard.update({ where: { id }, data: { active: false } });
  revalidatePath("/admin/giftcards");
}

// Generic point-of-sale charge against a gift card's balance — for anything
// that isn't a Booking (a product, a walk-in service paid through the card,
// etc). Scanning the card's QR lands on its detail page, which calls this.
// Paying for an actual Booking still goes through payWithGiftCard in
// admin-bookings.ts, which also awards loyalty points for the booking.
export async function chargeGiftCard(input: unknown) {
  await requireAdmin();
  const data = chargeGiftCardSchema.parse(input);

  const giftCard = await prisma.giftCard.findUnique({ where: { code: data.code.toUpperCase() } });
  if (!giftCard) throw new Error("Gift card no encontrada");
  if (!giftCard.active) throw new Error("Esta gift card está desactivada");
  if (giftCard.expiresAt && giftCard.expiresAt < new Date()) throw new Error("La gift card está vencida");
  if (Number(giftCard.remainingAmount) < data.amount) {
    throw new Error("El saldo de la gift card no alcanza para ese monto");
  }

  await prisma.$transaction([
    prisma.giftCard.update({
      where: { id: giftCard.id },
      data: { remainingAmount: { decrement: data.amount } },
    }),
    prisma.giftCardTransaction.create({
      data: { giftCardId: giftCard.id, type: "REDEEM", amount: data.amount, note: data.note },
    }),
  ]);

  revalidatePath(`/admin/giftcards/${giftCard.code}`);
  revalidatePath("/admin/giftcards");
}

export async function uploadGiftCardReceipt(giftCardId: string, formData: FormData) {
  await requireAdmin();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Seleccioná una imagen");
  }

  const giftCard = await prisma.giftCard.findUnique({ where: { id: giftCardId } });
  if (!giftCard) throw new Error("Gift card no encontrada");

  const url = await saveUploadedFile(file, `giftcards/${giftCardId}`);
  await prisma.giftCard.update({ where: { id: giftCardId }, data: { receiptUrl: url } });

  revalidatePath(`/admin/giftcards/${giftCard.code}`);
  return { url };
}
