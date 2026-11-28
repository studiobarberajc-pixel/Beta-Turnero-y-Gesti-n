import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getTodayDateString, parseLocalDate, toDateString } from '../utils/scheduling';

interface DateCalendarProps {
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  allowPastDates?: boolean;
}

const WEEKDAYS_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export const DateCalendar: React.FC<DateCalendarProps> = ({
  selectedDate,
  onSelectDate,
  allowPastDates = false,
}) => {
  const todayStr = getTodayDateString();
  const initialRef = selectedDate ? parseLocalDate(selectedDate) : parseLocalDate(todayStr);

  const [viewYear, setViewYear] = useState(initialRef.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialRef.getMonth());

  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
    const startOffset = (firstOfMonth.getDay() + 6) % 7;

    const cells: Array<{
      dateStr: string | null;
      dayNum: number | null;
      isSunday: boolean;
      isPast: boolean;
      isToday: boolean;
    }> = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateStr: null, dayNum: null, isSunday: false, isPast: false, isToday: false });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      const dateStr = toDateString(d);
      const isSun = d.getDay() === 0;
      const isPast = !allowPastDates && dateStr < todayStr;
      cells.push({
        dateStr,
        dayNum: day,
        isSunday: isSun,
        isPast,
        isToday: dateStr === todayStr,
      });
    }

    return cells;
  }, [viewYear, viewMonth, todayStr, allowPastDates]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const todayDate = parseLocalDate(todayStr);
  const canGoPrev =
    allowPastDates ||
    viewYear > todayDate.getFullYear() ||
    (viewYear === todayDate.getFullYear() && viewMonth > todayDate.getMonth());

  return (
    <div className="rounded-xl bg-[#141416] border border-white/[0.08] p-4">
      <div className="flex items-center justify-between mb-4">
        <span className="font-serif text-base font-semibold text-[#F4F4F5]">
          {MONTHS_ES[viewMonth]} {viewYear}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrevMonth}
            disabled={!canGoPrev}
            aria-label="Mes anterior"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-white/10 text-zinc-300 hover:text-white hover:border-white/25 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Mes siguiente"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-white/10 text-zinc-300 hover:text-white hover:border-white/25 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-1.5">
        {WEEKDAYS_ES.map((day, idx) => (
          <div
            key={day}
            className={`text-center text-xs font-medium py-1 ${
              idx === 6 ? 'text-zinc-600' : 'text-zinc-400'
            }`}
          >
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {calendarDays.map((cell, idx) => {
          if (!cell.dateStr || cell.dayNum === null) {
            return <div key={`empty-${idx}`} className="h-10" />;
          }

          const disabled = cell.isSunday || cell.isPast;
          const isSelected = cell.dateStr === selectedDate;

          return (
            <button
              key={cell.dateStr}
              type="button"
              disabled={disabled}
              onClick={() => onSelectDate(cell.dateStr!)}
              title={cell.isSunday ? 'Domingos cerrado' : undefined}
              className={`h-10 rounded-lg font-mono text-sm tabular-nums flex items-center justify-center relative transition-colors ${
                disabled
                  ? 'text-zinc-600/60 line-through cursor-not-allowed bg-transparent'
                  : isSelected
                  ? 'bg-[#D4AF37] text-[#121212] font-semibold cursor-pointer shadow-sm'
                  : cell.isToday
                  ? 'border border-[#D4AF37]/50 text-[#E5C158] hover:bg-[#D4AF37]/15 cursor-pointer'
                  : 'text-zinc-200 hover:bg-white/[0.07] cursor-pointer'
              }`}
            >
              {cell.dayNum}
            </button>
          );
        })}
      </div>

      <p className="mt-3 pt-3 border-t border-white/[0.06] text-xs text-zinc-500">
        Atención de lunes a sábados · Domingos cerrado
      </p>
    </div>
  );
};
