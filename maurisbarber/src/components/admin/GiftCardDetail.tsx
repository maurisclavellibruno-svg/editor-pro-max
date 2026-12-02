"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { chargeGiftCard, uploadGiftCardReceipt } from "@/actions/giftcards";

interface Transaction {
  id: string;
  type: "ISSUE" | "REDEEM";
  amount: number;
  note: string;
  createdAt: string;
}

interface GiftCard {
  id: string;
  code: string;
  initialAmount: number;
  remainingAmount: number;
  active: boolean;
  expiresAt: string | null;
  buyerName: string;
  buyerDocument: string;
  buyerPhone: string;
  receiptUrl: string | null;
  customerName: string | null;
  transactions: Transaction[];
}

export function GiftCardDetail({ giftCard, qrDataUrl }: { giftCard: GiftCard; qrDataUrl: string }) {
  const [remaining, setRemaining] = useState(giftCard.remainingAmount);
  const [transactions, setTransactions] = useState(giftCard.transactions);
  const [receiptUrl, setReceiptUrl] = useState(giftCard.receiptUrl);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/giftcards" className="text-sm font-medium text-ink-muted hover:text-ink">
          ← Gift cards
        </Link>
        <div className="mt-2 flex items-center gap-3">
          <h1 className="font-mono text-2xl font-semibold text-ink">{giftCard.code}</h1>
          {!giftCard.active && (
            <span className="rounded-full bg-surface-alt px-2 py-0.5 text-xs text-ink-muted">Inactiva</span>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <p className="text-sm font-semibold uppercase tracking-wider text-ink-muted">Saldo disponible</p>
            <p className="mt-2 text-3xl font-semibold text-ink">
              ${remaining} <span className="text-base font-normal text-ink-muted">/ ${giftCard.initialAmount}</span>
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              {giftCard.expiresAt ? `Vence el ${giftCard.expiresAt}` : "Sin vencimiento"}
            </p>
            <ChargeForm
              code={giftCard.code}
              remaining={remaining}
              disabled={!giftCard.active}
              onCharged={(amount, note, id) => {
                setRemaining((r) => r - amount);
                setTransactions((prev) => [
                  { id, type: "REDEEM", amount, note, createdAt: new Date().toISOString() },
                  ...prev,
                ]);
              }}
            />
          </section>

          <section className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-ink-muted">
              Datos de quien la compró
            </p>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-ink-muted">Nombre</dt>
                <dd className="font-medium text-ink">{giftCard.buyerName || "—"}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Cédula</dt>
                <dd className="font-medium text-ink">{giftCard.buyerDocument || "—"}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Teléfono</dt>
                <dd className="font-medium text-ink">{giftCard.buyerPhone || "—"}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Cliente registrado</dt>
                <dd className="font-medium text-ink">{giftCard.customerName ?? "—"}</dd>
              </div>
            </dl>

            <ReceiptUploader giftCardId={giftCard.id} receiptUrl={receiptUrl} onUploaded={setReceiptUrl} />
          </section>

          <section className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-ink-muted">Movimientos</p>
            <div className="divide-y divide-line">
              {transactions.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-ink">{t.type === "ISSUE" ? "Emisión" : "Cobro"}</p>
                    <p className="text-ink-muted">
                      {new Date(t.createdAt).toLocaleString("es-UY", { dateStyle: "short", timeStyle: "short" })}
                      {t.note && ` · ${t.note}`}
                    </p>
                  </div>
                  <p className={`font-semibold ${t.type === "REDEEM" ? "text-red-600" : "text-green-700"}`}>
                    {t.type === "REDEEM" ? "−" : "+"}${t.amount}
                  </p>
                </div>
              ))}
              {transactions.length === 0 && <p className="py-4 text-sm text-ink-muted">Sin movimientos.</p>}
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-line bg-white p-5 text-center shadow-card">
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-ink-muted">
              Código QR
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element -- a base64 data: URL, next/image can't optimize it anyway */}
            <img src={qrDataUrl} alt={`QR de ${giftCard.code}`} className="mx-auto h-auto w-full max-w-[240px]" />
            <p className="mt-3 text-xs text-ink-muted">
              Escaneándolo se abre directamente esta pantalla para cobrar.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function ChargeForm({
  code,
  remaining,
  disabled,
  onCharged,
}: {
  code: string;
  remaining: number;
  disabled: boolean;
  onCharged: (amount: number, note: string, id: string) => void;
}) {
  const [amount, setAmount] = useState<number>(0);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCharge() {
    setError(null);
    if (amount <= 0) {
      setError("Poné un monto mayor a 0");
      return;
    }
    setSaving(true);
    try {
      await chargeGiftCard({ code, amount, note });
      onCharged(amount, note, crypto.randomUUID());
      setAmount(0);
      setNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cobrar");
    } finally {
      setSaving(false);
    }
  }

  if (disabled) {
    return <p className="mt-4 text-sm text-ink-muted">Esta gift card está desactivada — no se puede cobrar.</p>;
  }

  return (
    <div className="mt-4 space-y-2 border-t border-line pt-4">
      <p className="text-sm font-medium text-ink-soft">Cobrar ahora</p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          min={0}
          max={remaining}
          value={amount || ""}
          onChange={(e) => setAmount(Number(e.target.value))}
          placeholder="Monto"
          className="w-28 rounded-xl border border-line px-3 py-2 text-sm"
        />
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Por qué es (opcional)"
          className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-sm"
        />
        <Button size="sm" variant="accent" onClick={handleCharge} disabled={saving}>
          {saving ? "Cobrando…" : "Cobrar"}
        </Button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

function ReceiptUploader({
  giftCardId,
  receiptUrl,
  onUploaded,
}: {
  giftCardId: string;
  receiptUrl: string | null;
  onUploaded: (url: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const formData = new FormData();
    formData.set("file", file);
    try {
      const result = await uploadGiftCardReceipt(giftCardId, formData);
      onUploaded(result.url);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-ink-soft">Comprobante de la transferencia</p>
        <label className="cursor-pointer text-sm font-medium text-accent">
          {uploading ? "Subiendo…" : receiptUrl ? "Reemplazar" : "+ Subir foto"}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
            disabled={uploading}
          />
        </label>
      </div>
      {receiptUrl ? (
        <div className="relative mt-3 aspect-video w-full max-w-xs overflow-hidden rounded-xl border border-line">
          <Image src={receiptUrl} alt="Comprobante de transferencia" fill className="object-contain" />
        </div>
      ) : (
        <p className="mt-2 text-sm text-ink-muted">Todavía no se subió el comprobante.</p>
      )}
    </div>
  );
}
