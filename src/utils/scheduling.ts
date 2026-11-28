import { Appointment, Barber } from '../types';

export const OPEN_HOUR_MINUTES = 10 * 60; // 10:00
export const CLOSE_HOUR_MINUTES = 21 * 60; // 21:00
export const SLOT_STEP_MINUTES = 30;

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isSunday(dateStr: string): boolean {
  if (!dateStr) return false;
  return parseLocalDate(dateStr).getDay() === 0;
}

export function getNextAvailableDate(fromDateStr = getTodayDateString()): string {
  const date = parseLocalDate(fromDateStr);
  if (date.getDay() === 0) {
    date.setDate(date.getDate() + 1);
  }
  return toDateString(date);
}

export function timeToMinutes(timeStr: string): number {
  const [hh, mm] = timeStr.split(':').map(Number);
  return hh * 60 + mm;
}

export function minutesToTime(totalMinutes: number): string {
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function calculateEndTime(startTime: string, durationMinutes: number): string {
  return minutesToTime(timeToMinutes(startTime) + durationMinutes);
}

export function generateTimeSlots(): string[] {
  const slots: string[] = [];
  for (let mins = OPEN_HOUR_MINUTES; mins <= CLOSE_HOUR_MINUTES; mins += SLOT_STEP_MINUTES) {
    slots.push(minutesToTime(mins));
  }
  return slots;
}

export function intervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number
): boolean {
  return startA < endB && endA > startB;
}

/**
 * Only "Solicitado" and "Confirmado" appointments block slots.
 * "Cancelado", "Ausente", and "Realizado" do not block future/open slots if needed,
 * though in historical days past slots are already unavailable.
 */
export function isBlockingStatus(status: Appointment['status']): boolean {
  return status === 'Solicitado' || status === 'Confirmado';
}

export function isBarberFreeForSlot(
  barberId: string,
  date: string,
  startTime: string,
  durationMinutes: number,
  appointments: Appointment[],
  excludeAppointmentId?: string
): boolean {
  const reqStart = timeToMinutes(startTime);
  const reqEnd = reqStart + durationMinutes;

  const barberAppointments = appointments.filter(
    (apt) =>
      apt.id !== excludeAppointmentId &&
      apt.date === date &&
      apt.barberId === barberId &&
      isBlockingStatus(apt.status)
  );

  for (const apt of barberAppointments) {
    const aptStart = timeToMinutes(apt.startTime);
    const aptEnd = timeToMinutes(apt.endTime);
    if (intervalsOverlap(reqStart, reqEnd, aptStart, aptEnd)) {
      return false;
    }
  }
  return true;
}

export function isPastTimeForToday(dateStr: string, startTime: string): boolean {
  const today = getTodayDateString();
  if (dateStr < today) return true;
  if (dateStr > today) return false;
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  return timeToMinutes(startTime) <= currentMinutes;
}

export function getSlotAvailability(
  date: string,
  startTime: string,
  durationMinutes: number,
  selectedBarberId: string | 'any',
  barbers: Barber[],
  appointments: Appointment[],
  options?: { allowPastTimes?: boolean; excludeAppointmentId?: string }
): { available: boolean; assignedBarber: Barber | null; reason?: string } {
  if (!date || isSunday(date)) {
    return { available: false, assignedBarber: null, reason: 'Domingo cerrado' };
  }

  if (!options?.allowPastTimes && isPastTimeForToday(date, startTime)) {
    return { available: false, assignedBarber: null, reason: 'Horario pasado' };
  }

  const activeBarbers = barbers.filter((b) => b.active);
  if (activeBarbers.length === 0) {
    return { available: false, assignedBarber: null, reason: 'Sin barberos activos' };
  }

  if (selectedBarberId !== 'any') {
    const targetBarber = activeBarbers.find((b) => b.id === selectedBarberId);
    if (!targetBarber) {
      return { available: false, assignedBarber: null, reason: 'Barbero no disponible' };
    }
    const free = isBarberFreeForSlot(
      targetBarber.id,
      date,
      startTime,
      durationMinutes,
      appointments,
      options?.excludeAppointmentId
    );
    return {
      available: free,
      assignedBarber: free ? targetBarber : null,
      reason: free ? undefined : 'Ocupado',
    };
  }

  // "any": pick the active barber who is free and has fewest appointments on that date
  const freeBarbers = activeBarbers.filter((b) =>
    isBarberFreeForSlot(
      b.id,
      date,
      startTime,
      durationMinutes,
      appointments,
      options?.excludeAppointmentId
    )
  );

  if (freeBarbers.length === 0) {
    return { available: false, assignedBarber: null, reason: 'Sin disponibilidad' };
  }

  const sortedByLoad = [...freeBarbers].sort((a, b) => {
    const loadA = appointments.filter(
      (apt) => apt.date === date && apt.barberId === a.id && isBlockingStatus(apt.status)
    ).length;
    const loadB = appointments.filter(
      (apt) => apt.date === date && apt.barberId === b.id && isBlockingStatus(apt.status)
    ).length;
    return loadA - loadB;
  });

  return {
    available: true,
    assignedBarber: sortedByLoad[0],
  };
}
