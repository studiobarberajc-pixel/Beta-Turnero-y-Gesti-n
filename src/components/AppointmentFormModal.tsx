import React, { useEffect, useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useBarberStore } from '../store/BarberContext';
import { Appointment, AppointmentStatus, PaymentMethod } from '../types';
import { formatARS, isValidEmail } from '../utils/formatters';
import {
  calculateEndTime,
  generateTimeSlots,
  getNextAvailableDate,
  getSlotAvailability,
  isSunday,
} from '../utils/scheduling';

interface AppointmentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingAppointment?: Appointment | null;
  defaultDate?: string;
}

export const AppointmentFormModal: React.FC<AppointmentFormModalProps> = ({
  isOpen,
  onClose,
  editingAppointment,
  defaultDate,
}) => {
  const { db, addAppointment, updateAppointment, showToast } = useBarberStore();
  const isEditing = Boolean(editingAppointment);

  const activeServices = useMemo(
    () => db.services.filter((s) => s.active || s.id === editingAppointment?.serviceId),
    [db.services, editingAppointment]
  );
  const activeBarbers = useMemo(
    () => db.barbers.filter((b) => b.active || b.id === editingAppointment?.barberId),
    [db.barbers, editingAppointment]
  );
  const timeSlots = useMemo(() => generateTimeSlots(), []);

  const [serviceId, setServiceId] = useState('');
  const [barberId, setBarberId] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [status, setStatus] = useState<AppointmentStatus>('Confirmado');

  useEffect(() => {
    if (!isOpen) return;
    if (editingAppointment) {
      setServiceId(editingAppointment.serviceId);
      setBarberId(editingAppointment.barberId);
      setDate(editingAppointment.date);
      setStartTime(editingAppointment.startTime);
      setClientName(editingAppointment.clientName);
      setClientPhone(editingAppointment.clientPhone);
      setClientEmail(editingAppointment.clientEmail);
      setPaymentMethod(editingAppointment.paymentMethod);
      setStatus(editingAppointment.status);
    } else {
      setServiceId(activeServices[0]?.id ?? '');
      setBarberId(activeBarbers[0]?.id ?? '');
      setDate(defaultDate && !isSunday(defaultDate) ? defaultDate : getNextAvailableDate());
      setStartTime('10:00');
      setClientName('');
      setClientPhone('');
      setClientEmail('');
      setPaymentMethod('efectivo');
      setStatus('Confirmado');
    }
  }, [isOpen, editingAppointment, activeServices, activeBarbers, defaultDate]);

  const selectedService = useMemo(
    () => db.services.find((s) => s.id === serviceId) ?? activeServices[0],
    [db.services, serviceId, activeServices]
  );
  const selectedBarber = useMemo(
    () => db.barbers.find((b) => b.id === barberId) ?? activeBarbers[0],
    [db.barbers, barberId, activeBarbers]
  );

  const pricing = useMemo(() => {
    const base = selectedService?.price ?? 0;
    const surcharge =
      paymentMethod === 'tarjeta'
        ? Math.round((base * db.config.cardSurchargePercent) / 100)
        : 0;
    return { base, surcharge, total: base + surcharge };
  }, [selectedService, paymentMethod, db.config.cardSurchargePercent]);

  const slotConflict = useMemo(() => {
    if (!selectedService || !selectedBarber || !date || !startTime) return false;
    const check = getSlotAvailability(
      date,
      startTime,
      selectedService.durationMinutes,
      selectedBarber.id,
      db.barbers,
      db.appointments,
      { allowPastTimes: true, excludeAppointmentId: editingAppointment?.id }
    );
    return !check.available;
  }, [
    selectedService,
    selectedBarber,
    date,
    startTime,
    db.barbers,
    db.appointments,
    editingAppointment,
  ]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !selectedBarber) {
      showToast('Debés tener al menos un servicio y barbero activo', 'error');
      return;
    }
    if (!clientName.trim() || !clientPhone.trim()) {
      showToast('Completá el nombre y teléfono del cliente', 'warning');
      return;
    }
    if (clientEmail.trim() && !isValidEmail(clientEmail)) {
      showToast('El correo electrónico ingresado no es válido', 'warning');
      return;
    }
    if (isSunday(date)) {
      showToast('Los domingos la barbería permanece cerrada', 'error');
      return;
    }

    const endTime = calculateEndTime(startTime, selectedService.durationMinutes);
    const normalizedEmail =
      clientEmail.trim().toLowerCase() ||
      `walkin.${clientPhone.replace(/\D/g, '') || Date.now()}@studiobarber.local`;

    if (isEditing && editingAppointment) {
      updateAppointment(editingAppointment.id, {
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        durationMinutes: selectedService.durationMinutes,
        barberId: selectedBarber.id,
        barberName: selectedBarber.name,
        date,
        startTime,
        endTime,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        clientEmail: normalizedEmail,
        paymentMethod,
        baseAmount: pricing.base,
        surchargeAmount: pricing.surcharge,
        totalAmount: pricing.total,
        status,
      });
    } else {
      addAppointment({
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        durationMinutes: selectedService.durationMinutes,
        barberId: selectedBarber.id,
        barberName: selectedBarber.name,
        date,
        startTime,
        endTime,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        clientEmail: normalizedEmail,
        paymentMethod,
        baseAmount: pricing.base,
        surchargeAmount: pricing.surcharge,
        totalAmount: pricing.total,
        status,
        isWalkIn: true,
      });
      showToast('Turno Walk-in registrado en la agenda', 'success');
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apt-form-title"
    >
      <div className="w-full max-w-xl rounded-2xl bg-[#18181B] border border-white/10 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] shrink-0">
          <h3 id="apt-form-title" className="font-serif text-xl font-semibold text-[#F4F4F5]">
            {isEditing ? 'Editar Turno' : 'Alta Rápida Walk-in'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar formulario"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Servicio
              </label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5]"
              >
                {activeServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.durationMinutes} min · {formatARS(s.price)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Barbero Asignado
              </label>
              <select
                value={barberId}
                onChange={(e) => setBarberId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5]"
              >
                {activeBarbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Fecha
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm font-mono text-[#F4F4F5]"
              />
              {isSunday(date) && (
                <p className="text-xs text-rose-400 mt-1">
                  Los domingos la barbería está cerrada.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Horario Inicio
              </label>
              <select
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm font-mono text-[#F4F4F5]"
              >
                {timeSlots.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot} hs
                  </option>
                ))}
              </select>
              {slotConflict && !isSunday(date) && (
                <p className="text-xs text-amber-400 mt-1">
                  Atención: este barbero ya tiene un turno superpuesto en ese horario.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Nombre del Cliente *
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Nombre y Apellido"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Teléfono / WhatsApp *
              </label>
              <input
                type="tel"
                required
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="11 5555-1234"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm font-mono text-[#F4F4F5]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Correo Electrónico (Opcional)
              </label>
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="cliente@correo.com"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Forma de Pago
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5]"
              >
                <option value="efectivo">Efectivo ({formatARS(pricing.base)})</option>
                <option value="transferencia">Transferencia ({formatARS(pricing.base)})</option>
                <option value="tarjeta">
                  Tarjeta (+{db.config.cardSurchargePercent}% ·{' '}
                  {formatARS(
                    pricing.base +
                      Math.round((pricing.base * db.config.cardSurchargePercent) / 100)
                  )}
                  )
                </option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Estado del Turno
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5]"
              >
                <option value="Confirmado">Confirmado</option>
                <option value="Realizado">Realizado</option>
                <option value="Solicitado">Solicitado</option>
                {isEditing && <option value="Ausente">Ausente</option>}
                {isEditing && <option value="Cancelado">Cancelado</option>}
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-4">
            <div>
              <span className="text-xs text-zinc-400 block">Total Final</span>
              <span className="font-mono text-lg font-semibold tabular-nums text-[#D4AF37]">
                {formatARS(pricing.total)} ARS
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-white/15 text-sm font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#121212] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                <span>{isEditing ? 'Guardar Cambios' : 'Registrar Turno'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
