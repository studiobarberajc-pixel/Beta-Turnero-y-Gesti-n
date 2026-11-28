import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Edit3,
  FileImage,
  MessageCircle,
  Plus,
  Trash2,
  UserX,
  XCircle,
} from 'lucide-react';
import { useBarberStore } from '../store/BarberContext';
import { Appointment, AppointmentStatus } from '../types';
import {
  formatARS,
  formatDateCompactES,
  getPaymentMethodLabel,
  sanitizeWhatsAppUrl,
} from '../utils/formatters';
import { getTodayDateString, timeToMinutes } from '../utils/scheduling';
import { AppointmentFormModal } from './AppointmentFormModal';
import { ReceiptModal } from './ReceiptModal';

interface AgendaViewProps {
  isAdmin?: boolean;
}

type StatusFilter = 'Todos' | 'Solicitado' | 'Confirmado' | 'Realizado' | 'Ausente';

const STATUS_BADGE_MAP: Record<
  AppointmentStatus,
  { label: string; className: string }
> = {
  Solicitado: {
    label: 'Solicitado',
    className: 'text-amber-300 bg-amber-500/10 border-amber-500/30',
  },
  Confirmado: {
    label: 'Confirmado',
    className: 'text-sky-300 bg-sky-500/10 border-sky-500/30',
  },
  Realizado: {
    label: 'Realizado',
    className: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
  },
  Ausente: {
    label: 'Ausente',
    className: 'text-orange-300 bg-orange-500/10 border-orange-500/30',
  },
  Cancelado: {
    label: 'Cancelado',
    className: 'text-rose-300 bg-rose-500/10 border-rose-500/30',
  },
};

export const AgendaView: React.FC<AgendaViewProps> = ({ isAdmin = false }) => {
  const { db, updateAppointmentStatus, deleteAppointment } = useBarberStore();

  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateString());
  const [showAllDates, setShowAllDates] = useState<boolean>(false);
  const [barberFilter, setBarberFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Todos');

  const [receiptTarget, setReceiptTarget] = useState<Appointment | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredAppointments = useMemo(() => {
    return db.appointments
      .filter((apt) => {
        if (!showAllDates && selectedDate && apt.date !== selectedDate) return false;
        if (barberFilter !== 'all' && apt.barberId !== barberFilter) return false;
        if (statusFilter !== 'Todos' && apt.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
      });
  }, [db.appointments, showAllDates, selectedDate, barberFilter, statusFilter]);

  const statusTabs: Array<{ value: StatusFilter; label: string }> = [
    { value: 'Todos', label: 'Todos' },
    { value: 'Solicitado', label: 'Solicitados' },
    { value: 'Confirmado', label: 'Confirmados' },
    { value: 'Realizado', label: 'Realizados' },
    { value: 'Ausente', label: 'Ausentes' },
  ];

  const handleOpenWalkIn = () => {
    setEditingAppointment(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (apt: Appointment) => {
    setEditingAppointment(apt);
    setIsFormOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header & Walk-In Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F4F4F5]">
            {isAdmin ? 'Agenda Completa del Local' : 'Agenda Diaria Operativa'}
          </h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Gestioná llegadas, confirmaciones y clientes walk-in en orden cronológico.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenWalkIn}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#121212] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Alta Rápida Walk-in</span>
        </button>
      </div>

      {/* Top Filters Bar */}
      <div className="p-4 rounded-2xl bg-[#18181B] border border-white/[0.08] space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Date Selector */}
          <div className="md:col-span-5 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[165px]">
              <Calendar className="w-4 h-4 text-[#D4AF37] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                disabled={showAllDates}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setShowAllDates(false);
                }}
                aria-label="Filtrar por fecha"
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm font-mono text-[#F4F4F5] disabled:opacity-40"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedDate(getTodayDateString());
                setShowAllDates(false);
              }}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                !showAllDates && selectedDate === getTodayDateString()
                  ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#E5C158]'
                  : 'border-white/10 bg-[#121212] text-zinc-300 hover:border-white/25'
              }`}
            >
              Hoy
            </button>

            <button
              type="button"
              onClick={() => setShowAllDates((v) => !v)}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showAllDates
                  ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#E5C158]'
                  : 'border-white/10 bg-[#121212] text-zinc-300 hover:border-white/25'
              }`}
            >
              Todas las fechas
            </button>
          </div>

          {/* Barber Filter */}
          <div className="md:col-span-3">
            <select
              value={barberFilter}
              onChange={(e) => setBarberFilter(e.target.value)}
              aria-label="Filtrar por barbero"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5]"
            >
              <option value="all">Todos los barberos</option>
              {db.barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Segmented Tabs */}
          <div className="md:col-span-4 flex items-center gap-1 p-1 rounded-xl bg-[#121212] border border-white/[0.06] overflow-x-auto">
            {statusTabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`flex-1 min-h-[34px] px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.value
                    ? 'bg-[#D4AF37] text-[#121212] font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Appointments Chronological List */}
      {filteredAppointments.length === 0 ? (
        <div className="rounded-2xl bg-[#18181B] border border-white/[0.08] p-10 text-center space-y-3">
          <p className="font-serif text-xl text-[#F4F4F5]">
            Sin turnos para los filtros seleccionados
          </p>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            No hay citas registradas para esta fecha o estado. Podés revisar todas las fechas
            o cargar un turno presencial Walk-in.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            {!showAllDates && (
              <button
                type="button"
                onClick={() => setShowAllDates(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-white/15 text-sm font-medium text-zinc-200 hover:border-white/30 transition-colors cursor-pointer"
              >
                Ver todas las fechas
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenWalkIn}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#121212] text-sm font-semibold transition-colors cursor-pointer"
            >
              Cargar Turno Walk-in
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredAppointments.map((apt) => {
            const statusInfo = STATUS_BADGE_MAP[apt.status];
            const isActionable =
              apt.status === 'Solicitado' || apt.status === 'Confirmado';

            return (
              <article
                key={apt.id}
                className="rounded-2xl bg-[#18181B] border border-white/[0.08] p-4 sm:p-5 transition-colors hover:border-white/15"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left: Time, Client & Service Metadata */}
                  <div className="flex flex-col sm:flex-row sm:items-start gap-4 min-w-0">
                    <div className="sm:w-36 shrink-0 pb-3 sm:pb-0 sm:pr-4 border-b sm:border-b-0 sm:border-r border-white/[0.08]">
                      <div className="font-mono text-lg font-semibold tabular-nums text-[#D4AF37]">
                        {apt.startTime} – {apt.endTime}
                      </div>
                      <div className="text-xs text-zinc-400 capitalize mt-0.5">
                        {formatDateCompactES(apt.date)}
                      </div>
                      <span
                        className={`mt-2 inline-block rounded-md border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${statusInfo.className}`}
                      >
                        {statusInfo.label}
                      </span>
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <h3 className="font-serif text-lg font-semibold text-[#F4F4F5]">
                          {apt.clientName}
                        </h3>
                        {apt.isWalkIn && (
                          <span className="text-xs text-[#E5C158] font-medium">
                            · Walk-in
                          </span>
                        )}
                        <span className="font-mono text-xs text-zinc-500 tabular-nums">
                          {apt.code}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-zinc-300">
                        <span className="font-medium text-[#F4F4F5]">{apt.serviceName}</span>
                        <span aria-hidden="true" className="text-zinc-600">
                          ·
                        </span>
                        <span>{apt.barberName}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-zinc-400 pt-0.5">
                        <a
                          href={sanitizeWhatsAppUrl(
                            apt.clientPhone,
                            `Hola ${apt.clientName}, te escribimos de Studio Barber AJC por tu turno de las ${apt.startTime} hs.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-emerald-400 hover:text-emerald-300 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{apt.clientPhone}</span>
                        </a>
                        <span aria-hidden="true" className="text-zinc-600">
                          ·
                        </span>
                        <span>{getPaymentMethodLabel(apt.paymentMethod)}</span>
                        <span aria-hidden="true" className="text-zinc-600">
                          ·
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-zinc-200">
                          {formatARS(apt.totalAmount)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Quick Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/[0.06]">
                    {apt.paymentMethod === 'transferencia' && apt.receiptImageBase64 && (
                      <button
                        type="button"
                        onClick={() => setReceiptTarget(apt)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs font-medium text-[#E5C158] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <FileImage className="w-3.5 h-3.5" />
                        <span>Ver Comprobante</span>
                      </button>
                    )}

                    {apt.status === 'Solicitado' && (
                      <button
                        type="button"
                        onClick={() => updateAppointmentStatus(apt.id, 'Confirmado')}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-xs font-semibold text-sky-300 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Confirmar</span>
                      </button>
                    )}

                    {isActionable && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateAppointmentStatus(apt.id, 'Realizado')}
                          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Realizado</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => updateAppointmentStatus(apt.id, 'Ausente')}
                          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-orange-600/20 hover:bg-orange-600/30 border border-orange-500/40 text-xs font-semibold text-orange-300 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>Ausente</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => updateAppointmentStatus(apt.id, 'Cancelado')}
                          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/35 text-xs font-semibold text-rose-300 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancelar</span>
                        </button>
                      </>
                    )}

                    {/* Admin-only Edit & Delete Controls */}
                    {isAdmin && (
                      <div className="flex items-center gap-1.5 pl-1 border-l border-white/10">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(apt)}
                          aria-label="Editar turno"
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-white/10 hover:border-[#D4AF37]/60 text-zinc-300 hover:text-[#D4AF37] transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        {confirmDeleteId === apt.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              deleteAppointment(apt.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Confirmar baja
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(apt.id)}
                            aria-label="Eliminar turno"
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-white/10 hover:border-rose-500/50 text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ReceiptModal
        appointment={receiptTarget}
        onClose={() => setReceiptTarget(null)}
      />

      <AppointmentFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingAppointment(null);
        }}
        editingAppointment={editingAppointment}
        defaultDate={selectedDate}
      />
    </div>
  );
};
