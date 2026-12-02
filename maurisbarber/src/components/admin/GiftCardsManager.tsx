"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { issueGiftCard } from "@/actions/giftcards";

interface GiftCard {
  id: string;
  code: string;
  initialAmount: number;
  remainingAmount: number;
  active: boolean;
  buyerName: string;
  customerName: string | null;
  expiresAt: string | null;
}

export function GiftCardsManager({ giftCards }: { giftCards: GiftCard[] }) {
  const router = useRouter();
  const [list, setList] = useState(giftCards);
  const [showForm, setShowForm] = useState(false);
  const [lookup, setLookup] = useState("");

  function goToCode() {
    if (!lookup.trim()) return;
    router.push(`/admin/giftcards/${lookup.trim().toUpperCase()}`);
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-ink">Gift cards</h1>
        <div className="flex gap-2">
          <input
            type="text"
            value={lookup}
            onChange={(e) => setLookup(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && goToCode()}
            placeholder="Buscar código (MB-XXXXXX)"
            className="w-48 rounded-xl border border-line px-3 py-2 text-sm"
          />
          <Button variant="outline" onClick={goToCode}>
            Buscar
          </Button>
          <Button variant="accent" onClick={() => setShowForm(true)}>
            + Emitir gift card
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt text-left text-xs uppercase tracking-wider text-ink-muted">
            <tr>
              <th className="px-5 py-3">Código</th>
              <th className="px-5 py-3">Compró</th>
              <th className="px-5 py-3">Saldo</th>
              <th className="px-5 py-3">Vence</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((g) => (
              <tr key={g.id}>
                <td className="px-5 py-3">
                  <Link href={`/admin/giftcards/${g.code}`} className="font-mono font-medium text-accent">
                    {g.code}
                  </Link>
                </td>
                <td className="px-5 py-3 text-ink-muted">{g.buyerName || g.customerName || "—"}</td>
                <td className="px-5 py-3 text-ink-muted">
                  ${g.remainingAmount} / ${g.initialAmount}
                </td>
                <td className="px-5 py-3 text-ink-muted">{g.expiresAt ?? "Sin vencimiento"}</td>
                <td className="px-5 py-3">
                  {g.active ? (
                    <Link href={`/admin/giftcards/${g.code}`} className="text-sm font-medium text-ink-muted hover:text-ink">
                      Ver / cobrar
                    </Link>
                  ) : (
                    <span className="text-ink-muted">Inactiva</span>
                  )}
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-ink-muted">
                  Todavía no emitiste ninguna gift card.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <IssueGiftCardModal
          onClose={() => setShowForm(false)}
          onIssued={(card) => setList([card, ...list])}
        />
      )}
    </div>
  );
}

function IssueGiftCardModal({
  onClose,
  onIssued,
}: {
  onClose: () => void;
  onIssued: (card: GiftCard) => void;
}) {
  const [amount, setAmount] = useState(1000);
  const [buyerName, setBuyerName] = useState("");
  const [buyerDocument, setBuyerDocument] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issuedCode, setIssuedCode] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const result = await issueGiftCard({ amount, buyerName, buyerDocument, buyerPhone, expiresAt });
      setIssuedCode(result.code);
      onIssued({
        id: result.id,
        code: result.code,
        initialAmount: amount,
        remainingAmount: amount,
        active: true,
        buyerName,
        customerName: null,
        expiresAt: expiresAt || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo emitir la gift card");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-floating">
        <h2 className="text-lg font-semibold text-ink">Emitir gift card</h2>
        {issuedCode ? (
          <div className="mt-4">
            <p className="text-sm text-ink-muted">Código generado:</p>
            <p className="mt-1 rounded-xl bg-surface-alt px-4 py-3 font-mono text-lg font-semibold text-ink">
              {issuedCode}
            </p>
            <p className="mt-3 text-sm text-ink-muted">
              Entrá a su página de detalle para ver el QR y subir el comprobante de la transferencia cuando
              lo recibas.
            </p>
            <div className="mt-4 flex gap-3">
              <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
                Cerrar
              </Button>
              <a
                href={`/admin/giftcards/${issuedCode}`}
                className="flex flex-1 items-center justify-center rounded-xl bg-accent px-4 text-sm font-medium text-white"
              >
                Ver detalle
              </a>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink-soft">Monto ($)</span>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full rounded-xl border border-line px-4 py-3"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink-soft">Nombre de quien compra</span>
              <input
                type="text"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                required
                className="w-full rounded-xl border border-line px-4 py-3"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink-soft">Cédula</span>
              <input
                type="text"
                value={buyerDocument}
                onChange={(e) => setBuyerDocument(e.target.value)}
                required
                className="w-full rounded-xl border border-line px-4 py-3"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink-soft">Teléfono</span>
              <input
                type="text"
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                required
                className="w-full rounded-xl border border-line px-4 py-3"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink-soft">Vencimiento (opcional)</span>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full rounded-xl border border-line px-4 py-3"
              />
            </label>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex gap-3 pt-2">
              <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" variant="accent" className="flex-1" disabled={saving}>
                {saving ? "Emitiendo…" : "Emitir"}
              </Button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
