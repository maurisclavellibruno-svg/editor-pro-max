"use client";

const DAY_LABELS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

function toDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

interface DatePickerProps {
  selectedDate: string | null;
  onSelect: (date: string) => void;
  daysAhead?: number;
  /** Dates ("YYYY-MM-DD") to show grayed out and non-clickable — closed days
   * or days with zero free slots. */
  disabledDates?: Set<string>;
  /** True while `disabledDates` is still loading — disables nothing yet. */
  loadingDisabled?: boolean;
  /** Dates ("YYYY-MM-DD") to always show as extra chips even if they fall
   * beyond `daysAhead` — e.g. a service restricted to two specific holiday
   * dates far outside the normal lookahead window still needs to be
   * selectable the moment the customer picks that service, not just once
   * the calendar scrolls close enough to them on its own. */
  extraDates?: string[];
}

export function DatePicker({
  selectedDate,
  onSelect,
  daysAhead = 21,
  disabledDates,
  loadingDisabled,
  extraDates = [],
}: DatePickerProps) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const days = Array.from({ length: daysAhead }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() + i);
    return date;
  });

  const alreadyShown = new Set(days.map(toDateStr));
  const extra = extraDates
    .filter((d) => !alreadyShown.has(d))
    .map(parseDateStr)
    .filter((d) => d.getTime() >= today.getTime());

  const allDays = [...days, ...extra].sort((a, b) => a.getTime() - b.getTime());

  return (
    <div className="flex gap-2 overflow-x-auto pb-2">
      {allDays.map((date) => {
        const dateStr = toDateStr(date);
        const isSelected = dateStr === selectedDate;
        const isDisabled = !loadingDisabled && disabledDates?.has(dateStr);
        return (
          <button
            key={dateStr}
            type="button"
            disabled={isDisabled}
            onClick={() => onSelect(dateStr)}
            className={`flex min-w-[64px] shrink-0 flex-col items-center rounded-2xl border px-3 py-3 transition-colors ${
              isDisabled
                ? "cursor-not-allowed border-ivory/5 bg-noir-soft text-ivory-soft/30"
                : isSelected
                  ? "border-gold bg-gold text-noir"
                  : "border-gold/15 bg-noir-soft text-ivory hover:border-gold/40"
            }`}
          >
            <span className="text-xs uppercase opacity-70">{DAY_LABELS[date.getDay()]}</span>
            <span className="text-lg font-semibold">{date.getDate()}</span>
          </button>
        );
      })}
    </div>
  );
}
