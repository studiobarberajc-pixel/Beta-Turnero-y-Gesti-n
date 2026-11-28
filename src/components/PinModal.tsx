import React, { useCallback, useEffect, useState } from 'react';
import { Delete, KeyRound, X } from 'lucide-react';
import { useBarberStore } from '../store/BarberContext';

interface PinModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export const PinModal: React.FC<PinModalProps> = ({ isOpen, onClose }) => {
  const { authenticateWithPin } = useBarberStore();
  const [pin, setPin] = useState('');
  const [hasError, setHasError] = useState(false);

  const resetAndClose = useCallback(() => {
    setPin('');
    setHasError(false);
    onClose();
  }, [onClose]);

  const trySubmit = useCallback(
    (candidatePin: string) => {
      if (candidatePin.length !== 6) return;
      const grantedRole = authenticateWithPin(candidatePin);
      if (grantedRole) {
        setPin('');
        setHasError(false);
        onClose();
      } else {
        setHasError(true);
        setTimeout(() => {
          setPin('');
          setHasError(false);
        }, 420);
      }
    },
    [authenticateWithPin, onClose]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (pin.length >= 6) return;
      const next = pin + digit;
      setPin(next);
      setHasError(false);
      if (next.length === 6) {
        setTimeout(() => trySubmit(next), 120);
      }
    },
    [pin, trySubmit]
  );

  const handleBackspace = useCallback(() => {
    setPin((prev) => prev.slice(0, -1));
    setHasError(false);
  }, []);

  const handleClear = useCallback(() => {
    setPin('');
    setHasError(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        resetAndClose();
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (/^[0-9]$/.test(e.key)) {
        handleDigit(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, resetAndClose, handleBackspace, handleDigit]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#18181B] border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-4 h-4 text-[#D4AF37]" />
            <h2 id="pin-modal-title" className="font-serif text-lg font-semibold text-[#F4F4F5]">
              Acceso Staff
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Cerrar teclado de acceso"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          <p className="text-sm text-zinc-400 text-center mb-5">
            Ingresá tu PIN personal de 6 dígitos para acceder al panel operativo o administrativo.
          </p>

          {/* 6-digit PIN indicator slots */}
          <div
            className={`grid grid-cols-6 gap-2.5 mb-6 transition-transform duration-150 ${
              hasError ? 'translate-x-1.5' : ''
            }`}
          >
            {Array.from({ length: 6 }).map((_, idx) => {
              const filled = idx < pin.length;
              return (
                <div
                  key={idx}
                  className={`h-12 rounded-xl border flex items-center justify-center font-mono text-lg font-semibold transition-colors ${
                    hasError
                      ? 'border-rose-500/70 bg-rose-500/10 text-rose-300'
                      : filled
                      ? 'border-[#D4AF37] bg-[#D4AF37]/10 text-[#E5C158]'
                      : 'border-white/10 bg-[#121212] text-zinc-600'
                  }`}
                >
                  {filled ? '•' : ''}
                </div>
              );
            })}
          </div>

          {/* Numeric Keypad */}
          <div className="grid grid-cols-3 gap-2.5">
            {KEYPAD_DIGITS.map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                className="min-h-[52px] rounded-xl bg-[#222226] hover:bg-[#2A2A2F] active:scale-[0.97] border border-white/[0.06] font-mono text-lg font-medium text-[#F4F4F5] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
              >
                {digit}
              </button>
            ))}

            <button
              type="button"
              onClick={handleClear}
              className="min-h-[52px] rounded-xl bg-[#1A1A1D] hover:bg-[#252529] active:scale-[0.97] border border-white/[0.06] text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-all cursor-pointer"
            >
              Limpiar
            </button>

            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="min-h-[52px] rounded-xl bg-[#222226] hover:bg-[#2A2A2F] active:scale-[0.97] border border-white/[0.06] font-mono text-lg font-medium text-[#F4F4F5] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              0
            </button>

            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Borrar último dígito"
              className="min-h-[52px] rounded-xl bg-[#1A1A1D] hover:bg-[#252529] active:scale-[0.97] border border-white/[0.06] flex items-center justify-center text-zinc-300 hover:text-white transition-all cursor-pointer"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
