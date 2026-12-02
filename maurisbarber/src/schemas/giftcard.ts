import { z } from "zod";

export const issueGiftCardSchema = z.object({
  amount: z.coerce.number().positive("El monto debe ser mayor a 0"),
  buyerName: z.string().trim().min(1, "Falta el nombre"),
  buyerDocument: z.string().trim().min(1, "Falta la cédula"),
  buyerPhone: z.string().trim().min(6, "Falta el teléfono"),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

export type IssueGiftCardInput = z.infer<typeof issueGiftCardSchema>;

export const chargeGiftCardSchema = z.object({
  code: z.string().trim().min(1, "Falta el código"),
  amount: z.coerce.number().positive("El monto debe ser mayor a 0"),
  note: z.string().trim().max(200).optional().default(""),
});

export type ChargeGiftCardInput = z.infer<typeof chargeGiftCardSchema>;
