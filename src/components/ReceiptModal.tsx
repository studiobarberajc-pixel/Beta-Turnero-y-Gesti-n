import React from 'react';
import { FileCheck2, X } from 'lucide-react';
import { Appointment } from '../types';
import { formatARS, formatDateCompactES } from '../utils/formatters';

interface ReceiptModalProps {
  appointment: Appointment | null;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ appointment, onClose }) => {
  if (!appointment || !appointment.receiptImageBase64) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#18181B] border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <FileCheck2 className="w-4 h-4 text-[#D4AF37]" />
            <h3 id="receipt-modal-title" className="font-serif text-lg font-semibold text-[#F4F4F5]">
              Comprobante de Transferencia
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar comprobante"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400 pb-3 border-b border-white/[0.08]">
            <span>
              Cliente: <strong className="text-zinc-200 font-medium">{appointment.clientName}</strong>
            </span>
            <span className="font-mono tabular-nums text-[#D4AF37] font-medium">
              {formatARS(appointment.totalAmount)} · {formatDateCompactES(appointment.date)} {appointment.startTime} hs
            </span>
          </div>

          <div className="rounded-xl bg-[#121212] border border-white/[0.06] overflow-hidden flex items-center justify-center max-h-[65vh]">
            <img
              src={appointment.receiptImageBase64}
              alt={`Comprobante de transferencia de ${appointment.clientName}`}
              referrerPolicy="no-referrer"
              className="max-h-[62vh] w-auto object-contain"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-5 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#121212] text-sm font-semibold transition-colors cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
