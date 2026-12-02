import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { GiftCardDetail } from "@/components/admin/GiftCardDetail";

export const dynamic = "force-dynamic";

export default async function GiftCardDetailPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;

  const giftCard = await prisma.giftCard.findUnique({
    where: { code: code.toUpperCase() },
    include: { customer: true, transactions: { orderBy: { createdAt: "desc" } } },
  });
  if (!giftCard) notFound();

  // Encodes this exact page's URL — scanning it with a phone opens straight
  // to the balance and the "Cobrar ahora" action, no typing the code in.
  const baseUrl = process.env.NEXTAUTH_URL ?? "";
  const qrDataUrl = await QRCode.toDataURL(`${baseUrl}/admin/giftcards/${giftCard.code}`, {
    width: 240,
    margin: 1,
  });

  return (
    <GiftCardDetail
      giftCard={{
        id: giftCard.id,
        code: giftCard.code,
        initialAmount: Number(giftCard.initialAmount),
        remainingAmount: Number(giftCard.remainingAmount),
        active: giftCard.active,
        expiresAt: giftCard.expiresAt ? giftCard.expiresAt.toISOString().slice(0, 10) : null,
        buyerName: giftCard.buyerName,
        buyerDocument: giftCard.buyerDocument,
        buyerPhone: giftCard.buyerPhone,
        receiptUrl: giftCard.receiptUrl,
        customerName: giftCard.customer ? `${giftCard.customer.firstName} ${giftCard.customer.lastName}` : null,
        transactions: giftCard.transactions.map((t) => ({
          id: t.id,
          type: t.type,
          amount: Number(t.amount),
          note: t.note,
          createdAt: t.createdAt.toISOString(),
        })),
      }}
      qrDataUrl={qrDataUrl}
    />
  );
}
