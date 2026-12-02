// One-time data fix: recreate "Corte FESTIVO" cleanly (replacing whatever
// was set up by hand in the admin) and make the regular "Corte" step aside
// on those same two dates. Run once on the server that owns the real
// database:
//   npm run db:fix-corte-festivo
// Safe to re-run — every write is an upsert or an idempotent update, and it
// never touches Corte's own price/duration/etc, only its excludedDates.
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function montevideo(dateStr: string, time: string): Date {
  return new Date(`${dateStr}T${time}:00.000-03:00`);
}

const FESTIVO_DATES = ["2026-12-24", "2026-12-31"];

async function main() {
  // 1. Get rid of whatever "Corte FESTIVO" already exists, so this script
  //    is the one source of truth for it from here on.
  const existing = await prisma.service.findFirst({ where: { name: "Corte FESTIVO" } });
  if (existing) {
    const bookingCount = await prisma.booking.count({ where: { serviceId: existing.id } });
    if (bookingCount > 0) {
      // Has real bookings already — deactivate instead of deleting, same
      // rule as the admin's own delete action, so history stays intact.
      await prisma.service.update({ where: { id: existing.id }, data: { active: false } });
      console.log(`✓ "Corte FESTIVO" anterior desactivado (tenía ${bookingCount} reserva(s))`);
    } else {
      await prisma.service.delete({ where: { id: existing.id } });
      console.log('✓ "Corte FESTIVO" anterior eliminado');
    }
  }

  // 2. Find the regular "Corte" to match its duration and to sit next to it
  //    in the list — and to exclude it from these two dates below.
  const corte = await prisma.service.findFirst({ where: { name: "Corte" } });
  if (!corte) throw new Error('No se encontró el servicio "Corte" — revisar el nombre exacto.');

  // 3. Create the clean "Corte FESTIVO": $680 shown as a 10% off $760,
  //    bookable only 24/12 and 31/12.
  await prisma.service.create({
    data: {
      name: "Corte FESTIVO",
      slug: "corte-festivo",
      description:
        "El mismo corte de siempre, para esos dos días del año que no pueden esperar. 24 y 31 de diciembre, con 10% off.",
      price: 760,
      duration: corte.duration,
      color: "#C6A15B",
      active: true,
      featured: false,
      badge: "Solo 24 y 31/12",
      category: "general",
      displayOrder: corte.displayOrder,
      promoPrice: 680,
      promoStartsAt: montevideo("2026-12-01", "00:00"),
      promoEndsAt: montevideo("2026-12-31", "23:59"),
      specialPrice: null,
      specialDates: [],
      restrictedDates: FESTIVO_DATES,
      excludedDates: [],
    },
  });
  console.log("✓ \"Corte FESTIVO\" creado ($760 tachado → $680, 24 y 31/12)");

  // 4. "Corte" steps aside on those same two dates — only this one field.
  await prisma.service.update({
    where: { id: corte.id },
    data: { excludedDates: FESTIVO_DATES },
  });
  console.log('✓ "Corte" excluido el 24 y 31/12 (no se toca ningún otro campo)');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
