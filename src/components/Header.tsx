import React from 'react';
import { Lock, LogOut } from 'lucide-react';
import { useBarberStore } from '../store/BarberContext';

interface HeaderProps {
  onOpenPinModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenPinModal }) => {
  const { role, logout } = useBarberStore();

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#121212]/90 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Editorial Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            if (role !== 'client') {
              e.preventDefault();
            }
          }}
          className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded"
        >
          Studio Barber AJC
        </a>

        {/* Zone 2: Clean single-line navigation or role context */}
        {role === 'client' ? (
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400"
          >
            <a
              href="#horarios"
              className="hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
            >
              Horarios
            </a>
            <a
              href="#ubicacion"
              className="hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
            >
              Ubicación
            </a>
            <a
              href="#servicios"
              className="hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
            >
              Servicios
            </a>
            <a
              href="#reservar"
              className="hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
            >
              Reservar
            </a>
          </nav>
        ) : (
          <div className="hidden md:flex items-center gap-2 text-sm text-zinc-400 whitespace-nowrap shrink-0">
            <span className="text-[#D4AF37] font-medium">
              {role === 'admin'
                ? 'Panel Maestro · Administración Jefe'
                : 'Panel Operativo · Barberos'}
            </span>
          </div>
        )}

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          {role === 'client' ? (
            <button
              type="button"
              onClick={onOpenPinModal}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg border border-white/15 bg-[#1A1A1A] hover:border-[#D4AF37]/60 hover:text-[#D4AF37] text-xs sm:text-sm font-medium text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Acceso Staff</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs sm:text-sm font-medium text-[#E5C158] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cerrar Sesión / Volver al Portal Cliente</span>
              <span className="sm:hidden">Cerrar Sesión</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
