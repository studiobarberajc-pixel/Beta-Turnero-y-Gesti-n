import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Calendar,
  Check,
  Clock,
  Copy,
  CreditCard,
  ImagePlus,
  Instagram,
  Landmark,
  MapPin,
  MessageCircle,
  Minus,
  Navigation,
  Plus,
  Scissors,
  Share2,
  Trash2,
  User,
} from 'lucide-react';
import { useBarberStore } from '../store/BarberContext';
import { Appointment, PaymentMethod } from '../types';
import {
  compressImageToBase64,
  formatARS,
  formatDateCompactES,
  formatDateES,
  getPaymentMethodLabel,
  isValidEmail,
} from '../utils/formatters';
import {
  calculateEndTime,
  generateTimeSlots,
  getNextAvailableDate,
  getSlotAvailability,
} from '../utils/scheduling';
import { DateCalendar } from './DateCalendar';
import { SmartImage } from './SmartImage';

const WEEKLY_SCHEDULE = [
  { day: 'Lunes', hours: '10:00 – 21:00 hs', open: true },
  { day: 'Martes', hours: '10:00 – 21:00 hs', open: true },
  { day: 'Miércoles', hours: '10:00 – 21:00 hs', open: true },
  { day: 'Jueves', hours: '10:00 – 21:00 hs', open: true },
  { day: 'Viernes', hours: '10:00 – 21:00 hs', open: true },
  { day: 'Sábado', hours: '10:00 – 21:00 hs', open: true },
  { day: 'Domingo', hours: 'Cerrado', open: false },
];

export const ClientPortal: React.FC = () => {
  const { db, addAppointment, showToast } = useBarberStore();

  const activeServices = useMemo(
    () => db.services.filter((s) => s.active),
    [db.services]
  );
  const activeBarbers = useMemo(
    () => db.barbers.filter((b) => b.active),
    [db.barbers]
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    () => activeServices[0]?.id ?? ''
  );
  const [selectedBarberId, setSelectedBarberId] = useState<string | 'any'>('any');
  const [selectedDate, setSelectedDate] = useState<string>(() => getNextAvailableDate());
  const [selectedTime, setSelectedTime] = useState<string>('');

  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [receiptBase64, setReceiptBase64] = useState<string>('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [confirmedTicket, setConfirmedTicket] = useState<Appointment | null>(null);

  // Illustrative map zoom state
  const [mapZoom, setMapZoom] = useState<number>(1);

  const selectedService = useMemo(
    () =>
      activeServices.find((s) => s.id === selectedServiceId) ?? activeServices[0] ?? null,
    [activeServices, selectedServiceId]
  );

  const selectedBarberObj = useMemo(() => {
    if (selectedBarberId === 'any') return null;
    return activeBarbers.find((b) => b.id === selectedBarberId) ?? null;
  }, [activeBarbers, selectedBarberId]);

  const timeSlots = useMemo(() => generateTimeSlots(), []);

  const slotsWithStatus = useMemo(() => {
    if (!selectedService) return [];
    return timeSlots.map((slot) => {
      const check = getSlotAvailability(
        selectedDate,
        slot,
        selectedService.durationMinutes,
        selectedBarberId,
        db.barbers,
        db.appointments
      );
      return {
        time: slot,
        endTime: calculateEndTime(slot, selectedService.durationMinutes),
        ...check,
      };
    });
  }, [timeSlots, selectedDate, selectedService, selectedBarberId, db.barbers, db.appointments]);

  const pricing = useMemo(() => {
    const base = selectedService?.price ?? 0;
    const surcharge =
      paymentMethod === 'tarjeta'
        ? Math.round((base * db.config.cardSurchargePercent) / 100)
        : 0;
    return {
      base,
      surcharge,
      total: base + surcharge,
    };
  }, [selectedService, paymentMethod, db.config.cardSurchargePercent]);

  const handleSelectServiceFromShowcase = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    setSelectedTime('');
    setConfirmedTicket(null);
    setStep(1);
    document.getElementById('reservar')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCopyText = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast(`${label} copiado al portapapeles`, 'info');
    } catch {
      showToast(`No se pudo copiar ${label}`, 'warning');
    }
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Por favor seleccioná una imagen (JPG, PNG o WEBP)', 'error');
      return;
    }
    setIsUploadingImage(true);
    try {
      const compressed = await compressImageToBase64(file);
      setReceiptBase64(compressed);
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next.receipt;
        return next;
      });
      showToast('Comprobante adjuntado correctamente', 'success');
    } catch {
      showToast('Error al procesar la imagen del comprobante', 'error');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleNextStep = () => {
    if (step === 1) {
      if (!selectedService) {
        showToast('Seleccioná un servicio para continuar', 'warning');
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (!selectedDate || !selectedTime) {
        showToast('Elegí una fecha y horario disponible', 'warning');
        return;
      }
      const currentSlot = slotsWithStatus.find((s) => s.time === selectedTime);
      if (!currentSlot?.available) {
        showToast('El horario seleccionado ya no está disponible', 'error');
        setSelectedTime('');
        return;
      }
      setStep(3);
    }
  };

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) return;

    const errors: Record<string, string> = {};
    if (!clientName.trim() || clientName.trim().length < 2) {
      errors.name = 'Ingresá tu nombre y apellido.';
    }
    if (!isValidEmail(clientEmail)) {
      errors.email = 'Ingresá un correo electrónico válido.';
    }
    if (!clientPhone.trim() || clientPhone.replace(/\D/g, '').length < 7) {
      errors.phone = 'Ingresá un teléfono o WhatsApp válido.';
    }
    if (paymentMethod === 'transferencia' && !receiptBase64) {
      errors.receipt = 'Debés adjuntar la captura del comprobante de transferencia.';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      showToast('Revisá los campos requeridos antes de confirmar', 'warning');
      return;
    }

    const slotCheck = getSlotAvailability(
      selectedDate,
      selectedTime,
      selectedService.durationMinutes,
      selectedBarberId,
      db.barbers,
      db.appointments
    );

    if (!slotCheck.available || !slotCheck.assignedBarber) {
      showToast('Ese horario acaba de ocuparse. Por favor elegí otro.', 'error');
      setSelectedTime('');
      setStep(2);
      return;
    }

    const created = addAppointment({
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      durationMinutes: selectedService.durationMinutes,
      barberId: slotCheck.assignedBarber.id,
      barberName: slotCheck.assignedBarber.name,
      date: selectedDate,
      startTime: selectedTime,
      endTime: calculateEndTime(selectedTime, selectedService.durationMinutes),
      clientName: clientName.trim(),
      clientEmail: clientEmail.trim().toLowerCase(),
      clientPhone: clientPhone.trim(),
      paymentMethod,
      baseAmount: pricing.base,
      surchargeAmount: pricing.surcharge,
      totalAmount: pricing.total,
      receiptImageBase64: paymentMethod === 'transferencia' ? receiptBase64 : undefined,
      status: 'Solicitado',
      isWalkIn: false,
    });

    setConfirmedTicket(created);
    showToast('¡Reserva enviada! Tu turno quedó en estado Solicitado.', 'success');
    document.getElementById('reservar')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleResetWizard = () => {
    setConfirmedTicket(null);
    setStep(1);
    setSelectedTime('');
    setClientName('');
    setClientEmail('');
    setClientPhone('');
    setPaymentMethod('efectivo');
    setReceiptBase64('');
    setFormErrors({});
  };

  const handleIllustrativeSocialClick = (network: string) => {
    showToast(`Perfil ilustrativo de ${network} · Próximamente enlace oficial`, 'info');
  };

  return (
    <div id="top" className="min-h-screen bg-[#121212] text-[#F4F4F5]">
      {/* 1. Hero Section — Directo y orientado a la reserva */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="text-xs sm:text-sm font-medium tracking-wide text-[#D4AF37]">
                Studio Barber AJC · Reservas Online
              </div>

              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold leading-[1.12] tracking-tight text-[#F4F4F5]">
                Elegí tu horario y servicio nosotros nos encargamos del resto.
              </h1>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#reservar"
                  className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-7 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#121212] font-semibold text-sm sm:text-base transition-colors whitespace-nowrap"
                >
                  <span>Reservar Turno</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#servicios"
                  className="inline-flex items-center justify-center min-h-[48px] px-5 py-3 rounded-xl border border-white/15 hover:border-white/30 text-sm font-medium text-zinc-200 transition-colors whitespace-nowrap"
                >
                  Ver Servicios
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[320px] rounded-2xl overflow-hidden border border-white/10 bg-[#1A1A1A]">
                <SmartImage
                  src="/src/assets/images/hero_barber_studio_1795659391741.jpg"
                  alt="Interior clásico de Studio Barber AJC con sillones de cuero y espejos dorados"
                  className="w-full h-full object-cover"
                  fallbackLabel="Studio Barber AJC"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#121212]/80 via-[#121212]/20 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                  <div>
                    <p className="font-serif text-lg font-semibold text-white">
                      Atención Personalizada
                    </p>
                    <p className="text-xs text-zinc-300 mt-0.5">
                      Turnos cada 30 min · Lunes a Sábados
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Horarios, Días Disponibles y Mapa Ilustrativo */}
      <section id="horarios" className="border-b border-white/[0.08] bg-[#141416]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-10">
          {/* Horarios y Días Disponibles con mayor protagonismo */}
          <div className="rounded-2xl bg-[#18181B] border border-[#D4AF37]/25 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#D4AF37]">
                  <Clock className="w-4 h-4" />
                  <span>Días y Horarios de Atención</span>
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F4F4F5]">
                  Abierto de Lunes a Sábados, de 10:00 a 21:00 hs
                </h2>
                <p className="text-sm text-zinc-400">
                  Turnos en intervalos de 30 minutos con confirmación inmediata y atención
                  presencial según disponibilidad.
                </p>
              </div>

              <a
                href="#reservar"
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#121212] font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <span>Ver Horarios Libres</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {WEEKLY_SCHEDULE.map((item) => (
                <div
                  key={item.day}
                  className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2 ${
                    item.open
                      ? 'bg-[#121212] border-white/10'
                      : 'bg-[#121212]/50 border-white/[0.04] opacity-70'
                  }`}
                >
                  <span
                    className={`text-sm font-semibold ${
                      item.open ? 'text-[#F4F4F5]' : 'text-zinc-500'
                    }`}
                  >
                    {item.day}
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      item.open ? 'text-[#D4AF37]' : 'text-zinc-500'
                    }`}
                  >
                    {item.hours}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Debajo: Mapa Ilustrativo tipo Google Maps */}
          <div id="ubicacion" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#F4F4F5]">
                  Ubicación del Estudio
                </h3>
                <p className="text-sm text-zinc-400">
                  Mapa ilustrativo de referencia · Próximamente integraremos la ubicación
                  exacta en Google Maps.
                </p>
              </div>
              <span className="text-xs font-mono text-zinc-400">
                Zona Centro · Fácil acceso
              </span>
            </div>

            <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#181B20] h-72 sm:h-80 select-none">
              {/* Illustrative Google Maps Dark Street Grid SVG */}
              <div
                className="w-full h-full transition-transform duration-200 origin-center"
                style={{ transform: `scale(${mapZoom})` }}
              >
                <svg
                  viewBox="0 0 1200 420"
                  className="w-full h-full object-cover"
                  preserveAspectRatio="xMidYMid slice"
                  role="img"
                  aria-label="Mapa ilustrativo de ubicación de Studio Barber AJC"
                >
                  {/* Base dark map terrain */}
                  <rect width="1200" height="420" fill="#171A21" />

                  {/* Park block */}
                  <rect x="60" y="45" width="210" height="130" rx="8" fill="#182620" />
                  <text
                    x="165"
                    y="115"
                    textAnchor="middle"
                    fill="#4B745D"
                    fontSize="12"
                    fontFamily="sans-serif"
                  >
                    Plaza Central
                  </text>

                  {/* City blocks */}
                  <rect x="310" y="45" width="220" height="130" rx="6" fill="#1E222B" />
                  <rect x="570" y="45" width="240" height="130" rx="6" fill="#1E222B" />
                  <rect x="850" y="45" width="280" height="130" rx="6" fill="#1E222B" />

                  <rect x="60" y="215" width="210" height="150" rx="6" fill="#1E222B" />
                  <rect x="310" y="215" width="220" height="150" rx="6" fill="#1E222B" />
                  <rect x="570" y="215" width="240" height="150" rx="6" fill="#222731" />
                  <rect x="850" y="215" width="280" height="150" rx="6" fill="#1E222B" />

                  {/* Secondary streets */}
                  <g stroke="#282E3A" strokeWidth="14">
                    <line x1="0" y1="195" x2="1200" y2="195" />
                    <line x1="290" y1="0" x2="290" y2="420" />
                    <line x1="830" y1="0" x2="830" y2="420" />
                  </g>

                  {/* Main Avenues */}
                  <g stroke="#343B4A" strokeWidth="22">
                    <line x1="550" y1="0" x2="550" y2="420" />
                    <line x1="0" y1="26" x2="1200" y2="26" />
                  </g>
                  <g stroke="#D4AF37" strokeOpacity="0.22" strokeWidth="2">
                    <line x1="550" y1="0" x2="550" y2="420" />
                    <line x1="0" y1="195" x2="1200" y2="195" />
                  </g>

                  {/* Street labels */}
                  <text
                    x="415"
                    y="200"
                    fill="#8A94A6"
                    fontSize="12"
                    fontFamily="sans-serif"
                  >
                    Av. Principal
                  </text>
                  <text
                    x="690"
                    y="200"
                    fill="#8A94A6"
                    fontSize="12"
                    fontFamily="sans-serif"
                  >
                    Bv. San Martín
                  </text>
                  <text
                    x="554"
                    y="120"
                    fill="#8A94A6"
                    fontSize="12"
                    fontFamily="sans-serif"
                    transform="rotate(-90 554 120)"
                  >
                    Calle 9 de Julio
                  </text>

                  {/* Transit / Reference markers */}
                  <circle cx="385" cy="195" r="5" fill="#60A5FA" />
                  <text x="396" y="182" fill="#93C5FD" fontSize="11" fontFamily="sans-serif">
                    Estación Centro
                  </text>

                  <circle cx="910" cy="195" r="5" fill="#60A5FA" />
                  <text x="920" y="182" fill="#93C5FD" fontSize="11" fontFamily="sans-serif">
                    Galería Norte
                  </text>

                  {/* Studio Barber AJC Pin Marker */}
                  <circle cx="620" cy="215" r="34" fill="#D4AF37" fillOpacity="0.14" />
                  <circle cx="620" cy="215" r="18" fill="#D4AF37" fillOpacity="0.25" />
                  <path
                    d="M620 178 C607 178 597 188 597 201 C597 217 620 236 620 236 C620 236 643 217 643 201 C643 188 633 178 620 178 Z"
                    fill="#D4AF37"
                    stroke="#121212"
                    strokeWidth="2.5"
                  />
                  <circle cx="620" cy="200" r="6.5" fill="#121212" />
                </svg>
              </div>

              {/* Map Floating Info Card (Top-Left) */}
              <div className="absolute top-4 left-4 max-w-xs rounded-xl bg-[#121212]/90 backdrop-blur-md border border-white/10 p-3.5 shadow-xl">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-serif text-sm font-semibold text-[#F4F4F5]">
                      Studio Barber AJC
                    </p>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Dirección ilustrativa · Zona Centro
                    </p>
                  </div>
                </div>
              </div>

              {/* Map Controls (Bottom-Right) */}
              <div className="absolute bottom-4 right-4 flex items-center gap-2">
                <div className="flex items-center rounded-xl bg-[#121212]/90 backdrop-blur-md border border-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setMapZoom((z) => Math.max(1, +(z - 0.15).toFixed(2)))}
                    aria-label="Alejar mapa ilustrativo"
                    className="w-10 h-10 flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="w-px h-5 bg-white/10" />
                  <button
                    type="button"
                    onClick={() => setMapZoom((z) => Math.min(1.45, +(z + 0.15).toFixed(2)))}
                    aria-label="Acercar mapa ilustrativo"
                    className="w-10 h-10 flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    showToast(
                      'Mapa ilustrativo · Próximamente disponible con Google Maps real',
                      'info'
                    )
                  }
                  className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#121212]/90 backdrop-blur-md border border-white/10 hover:border-[#D4AF37]/60 text-xs font-medium text-zinc-200 hover:text-[#D4AF37] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Cómo llegar</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Carta de Servicios — con opción de reservar */}
      <section id="servicios" className="border-b border-white/[0.08] bg-[#121212]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-5">
              <h2 className="font-serif text-3xl font-semibold text-[#F4F4F5]">
                Carta de Servicios
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                Cada turno incluye asesoramiento previo según la fisonomía y terminación
                prolija con productos seleccionados.
              </p>
              <div className="rounded-2xl overflow-hidden border border-white/[0.08] aspect-[4/3] bg-[#1A1A1A]">
                <SmartImage
                  src="/src/assets/images/service_beard_ritual_1795659393182.jpg"
                  alt="Herramientas tradicionales de barbería sobre piedra pizarra oscura"
                  className="w-full h-full object-cover"
                  fallbackLabel="Rituales de Barbería"
                />
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {activeServices.map((srv, index) => (
                <div
                  key={srv.id}
                  className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs text-[#D4AF37] tabular-nums">
                        {String(index + 1).padStart(2, '0')}.
                      </span>
                      <h3 className="font-serif text-xl font-semibold text-[#F4F4F5]">
                        {srv.name}
                      </h3>
                    </div>
                    {srv.description && (
                      <p className="text-sm text-zinc-400 max-w-xl">{srv.description}</p>
                    )}
                    <div className="flex items-center gap-2 text-xs text-zinc-400 pt-1">
                      <span>Duración estimada</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-zinc-200">
                        {srv.durationMinutes} min
                      </span>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <span className="font-mono text-xl font-semibold tabular-nums text-[#D4AF37]">
                      {formatARS(srv.price)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectServiceFromShowcase(srv.id)}
                      className="min-h-[40px] px-4 py-2 rounded-lg border border-white/15 hover:border-[#D4AF37] text-xs font-medium text-zinc-200 hover:text-[#D4AF37] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Reservar servicio
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Asistente de Reserva en 3 Pasos (sin bloque redundante de Nuestro Equipo) */}
      <section id="reservar" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="mb-8">
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F4F4F5]">
            Agendá tu Turno
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 mt-1.5">
            Completá los 3 pasos para confirmar tu horario al instante.
          </p>
        </div>

        {confirmedTicket ? (
          /* Visual Confirmation Ticket */
          <div className="max-w-2xl mx-auto rounded-2xl bg-[#18181B] border border-[#D4AF37]/40 overflow-hidden shadow-2xl">
            <div className="px-6 py-5 bg-[#D4AF37]/10 border-b border-[#D4AF37]/20 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#D4AF37] text-[#121212] flex items-center justify-center shrink-0">
                  <Check className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-semibold text-[#F4F4F5]">
                    ¡Turno Solicitado!
                  </h3>
                  <p className="text-xs text-zinc-300">
                    Guardamos tu reserva en la agenda de Studio Barber AJC.
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs text-zinc-400 block">Código de Reserva</span>
                <span className="font-mono text-base font-semibold text-[#D4AF37] tabular-nums">
                  {confirmedTicket.code}
                </span>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-3.5 rounded-xl bg-[#121212] border border-white/[0.06]">
                  <span className="text-xs text-zinc-400 block mb-1">Fecha y Horario</span>
                  <span className="font-medium text-[#F4F4F5] capitalize block">
                    {formatDateES(confirmedTicket.date)}
                  </span>
                  <span className="font-mono text-sm tabular-nums text-[#D4AF37] mt-0.5 block">
                    {confirmedTicket.startTime} – {confirmedTicket.endTime} hs
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#121212] border border-white/[0.06]">
                  <span className="text-xs text-zinc-400 block mb-1">Servicio y Barbero</span>
                  <span className="font-medium text-[#F4F4F5] block">
                    {confirmedTicket.serviceName} ({confirmedTicket.durationMinutes} min)
                  </span>
                  <span className="text-xs text-zinc-300 mt-0.5 block">
                    Profesional: {confirmedTicket.barberName}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#121212] border border-white/[0.06]">
                  <span className="text-xs text-zinc-400 block mb-1">Titular del Turno</span>
                  <span className="font-medium text-[#F4F4F5] block">
                    {confirmedTicket.clientName}
                  </span>
                  <span className="text-xs text-zinc-400 block mt-0.5">
                    {confirmedTicket.clientEmail} · {confirmedTicket.clientPhone}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#121212] border border-white/[0.06]">
                  <span className="text-xs text-zinc-400 block mb-1">Forma de Pago y Total</span>
                  <span className="font-medium text-[#F4F4F5] block">
                    {getPaymentMethodLabel(confirmedTicket.paymentMethod)}
                  </span>
                  <span className="font-mono text-base font-semibold tabular-nums text-[#D4AF37] mt-0.5 block">
                    {formatARS(confirmedTicket.totalAmount)} ARS
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4">
                <span className="text-xs text-zinc-400">
                  Estado actual: <strong className="text-[#E5C158]">Solicitado</strong> (te
                  confirmaremos a la brevedad).
                </span>
                <button
                  type="button"
                  onClick={handleResetWizard}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#121212] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  Hacer otra reserva
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 8 Columns: Guided 3-Step Wizard */}
            <div className="lg:col-span-8 space-y-6">
              {/* Step Progress Bar */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3 p-1.5 rounded-xl bg-[#1A1A1A] border border-white/[0.08]">
                {[
                  { num: 1 as const, label: '01. Servicio' },
                  { num: 2 as const, label: '02. Fecha y Hora' },
                  { num: 3 as const, label: '03. Datos y Pago' },
                ].map((item) => {
                  const isActive = step === item.num;
                  const isDone = step > item.num;
                  const canJump = item.num < step;
                  return (
                    <button
                      key={item.num}
                      type="button"
                      disabled={!canJump && !isActive}
                      onClick={() => canJump && setStep(item.num)}
                      className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap truncate ${
                        isActive
                          ? 'bg-[#D4AF37] text-[#121212] font-semibold'
                          : isDone
                          ? 'bg-white/[0.06] text-[#E5C158] hover:bg-white/10 cursor-pointer'
                          : 'text-zinc-500 cursor-default'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* STEP 1: Service & Barber */}
              {step === 1 && (
                <div className="rounded-2xl bg-[#18181B] border border-white/[0.08] p-5 sm:p-7 space-y-8">
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-[#F4F4F5] mb-1">
                      1. Elegí tu Servicio
                    </h3>
                    <p className="text-sm text-zinc-400 mb-4">
                      Seleccioná el servicio que querés realizarte.
                    </p>

                    {activeServices.length === 0 ? (
                      <p className="text-sm text-zinc-400 p-4 rounded-xl bg-[#121212] border border-white/[0.06]">
                        No hay servicios activos disponibles en este momento.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {activeServices.map((srv) => {
                          const isSelected = selectedService?.id === srv.id;
                          return (
                            <button
                              key={srv.id}
                              type="button"
                              onClick={() => {
                                setSelectedServiceId(srv.id);
                                setSelectedTime('');
                              }}
                              className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                                isSelected
                                  ? 'border-[#D4AF37] bg-[#D4AF37]/[0.08]'
                                  : 'border-white/[0.08] bg-[#121212] hover:border-white/25'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <span className="font-serif text-lg font-semibold text-[#F4F4F5]">
                                  {srv.name}
                                </span>
                                <span
                                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                    isSelected
                                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#121212]'
                                      : 'border-white/20'
                                  }`}
                                >
                                  {isSelected && <Check className="w-3.5 h-3.5" />}
                                </span>
                              </div>
                              <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                                <span className="text-xs text-zinc-400 font-mono tabular-nums">
                                  {srv.durationMinutes} min
                                </span>
                                <span className="font-mono text-base font-semibold tabular-nums text-[#D4AF37]">
                                  {formatARS(srv.price)}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="font-serif text-xl font-semibold text-[#F4F4F5] mb-1">
                      2. Elegí tu Barbero
                    </h3>
                    <p className="text-sm text-zinc-400 mb-4">
                      Podés elegir un profesional específico o ver la mayor disponibilidad.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBarberId('any');
                          setSelectedTime('');
                        }}
                        className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex items-center gap-3.5 ${
                          selectedBarberId === 'any'
                            ? 'border-[#D4AF37] bg-[#D4AF37]/[0.08]'
                            : 'border-white/[0.08] bg-[#121212] hover:border-white/25'
                        }`}
                      >
                        <div className="w-11 h-11 rounded-xl bg-[#222226] border border-white/10 flex items-center justify-center text-[#D4AF37] shrink-0">
                          <Scissors className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-sm text-[#F4F4F5]">
                            Cualquier barbero disponible
                          </div>
                          <div className="text-xs text-zinc-400 mt-0.5">
                            Muestra todos los horarios libres
                          </div>
                        </div>
                      </button>

                      {activeBarbers.map((barber) => {
                        const isSelected = selectedBarberId === barber.id;
                        return (
                          <button
                            key={barber.id}
                            type="button"
                            onClick={() => {
                              setSelectedBarberId(barber.id);
                              setSelectedTime('');
                            }}
                            className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex items-center gap-3.5 ${
                              isSelected
                                ? 'border-[#D4AF37] bg-[#D4AF37]/[0.08]'
                                : 'border-white/[0.08] bg-[#121212] hover:border-white/25'
                            }`}
                          >
                            <div className="w-11 h-11 rounded-xl overflow-hidden border border-white/10 shrink-0 bg-[#222226]">
                              <SmartImage
                                src={barber.avatarUrl}
                                alt={barber.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-sm text-[#F4F4F5] truncate">
                                {barber.name}
                              </div>
                              <div className="text-xs text-zinc-400 truncate mt-0.5">
                                {barber.specialty}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={handleNextStep}
                      disabled={!selectedService || activeBarbers.length === 0}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-7 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-40 text-[#121212] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Elegir Fecha y Horario</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: Smart Date & Time Picker */}
              {step === 2 && (
                <div className="rounded-2xl bg-[#18181B] border border-white/[0.08] p-5 sm:p-7 space-y-6">
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-[#F4F4F5] mb-1">
                      Fecha y Horario Disponible
                    </h3>
                    <p className="text-sm text-zinc-400">
                      Turnos cada 30 minutos entre las 10:00 y 21:00 hs. Los horarios que
                      se superponen con reservas existentes se bloquean automáticamente.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                    <div className="md:col-span-6">
                      <DateCalendar
                        selectedDate={selectedDate}
                        onSelectDate={(d) => {
                          setSelectedDate(d);
                          setSelectedTime('');
                        }}
                      />
                    </div>

                    <div className="md:col-span-6 space-y-3">
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span className="capitalize text-zinc-200 font-medium">
                          {formatDateES(selectedDate)}
                        </span>
                        <span className="font-mono tabular-nums">
                          {selectedService?.durationMinutes} min
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {slotsWithStatus.map((slot) => {
                          const isSelected = selectedTime === slot.time;
                          return (
                            <button
                              key={slot.time}
                              type="button"
                              disabled={!slot.available}
                              onClick={() => setSelectedTime(slot.time)}
                              title={
                                slot.available
                                  ? `Finaliza a las ${slot.endTime} hs`
                                  : slot.reason
                              }
                              className={`min-h-[44px] px-2 py-2 rounded-lg border font-mono text-sm tabular-nums transition-all flex flex-col items-center justify-center ${
                                !slot.available
                                  ? 'border-white/[0.04] bg-[#121212]/60 text-zinc-600 line-through cursor-not-allowed'
                                  : isSelected
                                  ? 'border-[#D4AF37] bg-[#D4AF37] text-[#121212] font-semibold cursor-pointer'
                                  : 'border-white/10 bg-[#121212] text-zinc-200 hover:border-[#D4AF37]/60 hover:text-white cursor-pointer'
                              }`}
                            >
                              <span>{slot.time}</span>
                            </button>
                          );
                        })}
                      </div>

                      {slotsWithStatus.every((s) => !s.available) && (
                        <p className="text-xs text-amber-400/90 pt-1">
                          No quedan horarios disponibles para esta fecha. Probá seleccionando
                          otro día u otro barbero.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-4 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl border border-white/15 hover:border-white/30 text-sm font-medium text-zinc-300 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Volver</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleNextStep}
                      disabled={!selectedTime}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-7 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-40 text-[#121212] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Continuar a Datos y Pago</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: Client Details & Payment */}
              {step === 3 && (
                <form
                  onSubmit={handleConfirmBooking}
                  noValidate
                  className="rounded-2xl bg-[#18181B] border border-white/[0.08] p-5 sm:p-7 space-y-7"
                >
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-[#F4F4F5] mb-1">
                      Tus Datos de Contacto
                    </h3>
                    <p className="text-sm text-zinc-400 mb-4">
                      Usaremos estos datos para confirmar tu turno y registrar tu historial.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="client-name"
                          className="block text-xs font-medium text-zinc-300 mb-1.5"
                        >
                          Nombre y Apellido *
                        </label>
                        <input
                          id="client-name"
                          type="text"
                          value={clientName}
                          onChange={(e) => {
                            setClientName(e.target.value);
                            if (formErrors.name) {
                              setFormErrors((p) => ({ ...p, name: '' }));
                            }
                          }}
                          placeholder="Ej. Lucas Pereyra"
                          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5] placeholder:text-zinc-600"
                        />
                        {formErrors.name && (
                          <p className="text-xs text-rose-400 mt-1">{formErrors.name}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="client-email"
                          className="block text-xs font-medium text-zinc-300 mb-1.5"
                        >
                          Correo Electrónico *
                        </label>
                        <input
                          id="client-email"
                          type="email"
                          value={clientEmail}
                          onChange={(e) => {
                            setClientEmail(e.target.value);
                            if (formErrors.email) {
                              setFormErrors((p) => ({ ...p, email: '' }));
                            }
                          }}
                          placeholder="nombre@correo.com"
                          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5] placeholder:text-zinc-600"
                        />
                        {formErrors.email && (
                          <p className="text-xs text-rose-400 mt-1">{formErrors.email}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="client-phone"
                          className="block text-xs font-medium text-zinc-300 mb-1.5"
                        >
                          Teléfono / WhatsApp *
                        </label>
                        <input
                          id="client-phone"
                          type="tel"
                          value={clientPhone}
                          onChange={(e) => {
                            setClientPhone(e.target.value);
                            if (formErrors.phone) {
                              setFormErrors((p) => ({ ...p, phone: '' }));
                            }
                          }}
                          placeholder="11 5555-1234"
                          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm font-mono text-[#F4F4F5] placeholder:text-zinc-600"
                        />
                        {formErrors.phone && (
                          <p className="text-xs text-rose-400 mt-1">{formErrors.phone}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Payment Method */}
                  <div className="pt-5 border-t border-white/[0.08]">
                    <h3 className="font-serif text-xl font-semibold text-[#F4F4F5] mb-1">
                      Forma de Pago
                    </h3>
                    <p className="text-sm text-zinc-400 mb-4">
                      Elegí cómo preferís abonar tu servicio.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('efectivo')}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer space-y-2 ${
                          paymentMethod === 'efectivo'
                            ? 'border-[#D4AF37] bg-[#D4AF37]/[0.08]'
                            : 'border-white/[0.08] bg-[#121212] hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Banknote className="w-5 h-5 text-[#D4AF37]" />
                          <span className="font-mono text-sm font-semibold tabular-nums text-[#F4F4F5]">
                            {formatARS(selectedService?.price ?? 0)}
                          </span>
                        </div>
                        <div>
                          <div className="text-sm font-medium text-[#F4F4F5]">Efectivo</div>
                          <div className="text-xs text-zinc-400">Abonás en el local</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('transferencia')}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer space-y-2 ${
                          paymentMethod === 'transferencia'
                            ? 'border-[#D4AF37] bg-[#D4AF37]/[0.08]'
                            : 'border-white/[0.08] bg-[#121212] hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Landmark className="w-5 h-5 text-[#D4AF37]" />
                          <span className="font-mono text-sm font-semibold tabular-nums text-[#F4F4F5]">
                            {formatARS(selectedService?.price ?? 0)}
                          </span>
                        </div>
                        <div>
                          <div className="text-sm font-medium text-[#F4F4F5]">
                            Transferencia
                          </div>
                          <div className="text-xs text-zinc-400">Adjuntá comprobante</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('tarjeta')}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer space-y-2 ${
                          paymentMethod === 'tarjeta'
                            ? 'border-[#D4AF37] bg-[#D4AF37]/[0.08]'
                            : 'border-white/[0.08] bg-[#121212] hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <CreditCard className="w-5 h-5 text-[#D4AF37]" />
                          <span className="font-mono text-sm font-semibold tabular-nums text-[#E5C158]">
                            {formatARS(
                              (selectedService?.price ?? 0) +
                                Math.round(
                                  ((selectedService?.price ?? 0) *
                                    db.config.cardSurchargePercent) /
                                    100
                                )
                            )}
                          </span>
                        </div>
                        <div>
                          <div className="text-sm font-medium text-[#F4F4F5]">Tarjeta</div>
                          <div className="text-xs text-zinc-400">
                            +{db.config.cardSurchargePercent}% recargo débito/crédito
                          </div>
                        </div>
                      </button>
                    </div>

                    {/* Transfer Details & Receipt Upload */}
                    {paymentMethod === 'transferencia' && (
                      <div className="mt-4 p-4 sm:p-5 rounded-xl bg-[#121212] border border-[#D4AF37]/30 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#D4AF37]">
                            Datos Bancarios (ARS)
                          </span>
                          <span className="text-xs text-zinc-400">
                            Titular: {db.config.bankHolder}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-[#1A1A1D] border border-white/[0.06]">
                            <div className="min-w-0">
                              <span className="text-[11px] text-zinc-400 block">Alias</span>
                              <span className="font-mono text-xs sm:text-sm text-[#F4F4F5] truncate block">
                                {db.config.bankAlias}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyText('Alias', db.config.bankAlias)}
                              aria-label="Copiar Alias"
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-white/10 hover:border-[#D4AF37] text-zinc-300 hover:text-[#D4AF37] transition-colors shrink-0 cursor-pointer"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-[#1A1A1D] border border-white/[0.06]">
                            <div className="min-w-0">
                              <span className="text-[11px] text-zinc-400 block">CBU / CVU</span>
                              <span className="font-mono text-xs text-[#F4F4F5] truncate block">
                                {db.config.bankCbu}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyText('CBU', db.config.bankCbu)}
                              aria-label="Copiar CBU"
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-white/10 hover:border-[#D4AF37] text-zinc-300 hover:text-[#D4AF37] transition-colors shrink-0 cursor-pointer"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-zinc-300 mb-2">
                            Adjuntar Comprobante de Transferencia (Obligatorio) *
                          </label>

                          {!receiptBase64 ? (
                            <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-xl border border-dashed border-white/20 hover:border-[#D4AF37]/60 bg-[#18181B] cursor-pointer transition-colors">
                              <ImagePlus className="w-6 h-6 text-[#D4AF37]" />
                              <span className="text-xs sm:text-sm text-zinc-300 font-medium text-center">
                                {isUploadingImage
                                  ? 'Procesando imagen...'
                                  : 'Tocá acá para subir la captura del comprobante'}
                              </span>
                              <span className="text-xs text-zinc-500">
                                Formatos JPG, PNG o WEBP
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleReceiptUpload}
                                className="sr-only"
                              />
                            </label>
                          ) : (
                            <div className="flex items-center gap-4 p-3 rounded-xl bg-[#18181B] border border-white/10">
                              <img
                                src={receiptBase64}
                                alt="Vista previa del comprobante"
                                referrerPolicy="no-referrer"
                                className="w-16 h-16 rounded-lg object-cover border border-white/10 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-emerald-400">
                                  Comprobante listo
                                </p>
                                <p className="text-xs text-zinc-400">
                                  Guardado correctamente para verificación del barbero.
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setReceiptBase64('')}
                                aria-label="Quitar comprobante"
                                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-white/5 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}

                          {formErrors.receipt && (
                            <p className="text-xs text-rose-400 mt-1.5">
                              {formErrors.receipt}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-4 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl border border-white/15 hover:border-white/30 text-sm font-medium text-zinc-300 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Cambiar Horario</span>
                    </button>

                    <button
                      type="submit"
                      disabled={isUploadingImage}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#121212] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-4 h-4" />
                      <span>Confirmar Reserva ({formatARS(pricing.total)})</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Right 4 Columns: Fixed Sticky Summary Panel */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 rounded-2xl bg-[#18181B] border border-white/[0.08] p-5 sm:p-6 space-y-5">
              <div className="pb-4 border-b border-white/[0.08] flex items-center justify-between">
                <h3 className="font-serif text-lg font-semibold text-[#F4F4F5]">
                  Resumen de Reserva
                </h3>
                <span className="font-mono text-xs text-[#D4AF37] tabular-nums">
                  Paso {step}/3
                </span>
              </div>

              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Scissors className="w-4 h-4 text-[#D4AF37] mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <span className="text-xs text-zinc-400 block">Servicio</span>
                    <span className="font-medium text-[#F4F4F5] block">
                      {selectedService ? selectedService.name : 'Sin seleccionar'}
                    </span>
                    {selectedService && (
                      <span className="font-mono text-xs text-zinc-400 tabular-nums">
                        {selectedService.durationMinutes} min · {formatARS(selectedService.price)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <User className="w-4 h-4 text-[#D4AF37] mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <span className="text-xs text-zinc-400 block">Barbero</span>
                    <span className="font-medium text-[#F4F4F5] block">
                      {selectedBarberObj
                        ? selectedBarberObj.name
                        : 'Cualquier barbero disponible'}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Calendar className="w-4 h-4 text-[#D4AF37] mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <span className="text-xs text-zinc-400 block">Fecha</span>
                    <span className="font-medium text-[#F4F4F5] capitalize block">
                      {selectedDate ? formatDateCompactES(selectedDate) : 'Sin definir'}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#D4AF37] mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <span className="text-xs text-zinc-400 block">Horario</span>
                    <span className="font-mono text-sm tabular-nums text-[#F4F4F5] block">
                      {selectedTime && selectedService
                        ? `${selectedTime} – ${calculateEndTime(
                            selectedTime,
                            selectedService.durationMinutes
                          )} hs`
                        : 'Pendiente de selección'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/[0.08] space-y-2 text-sm">
                <div className="flex items-center justify-between text-zinc-400">
                  <span>Subtotal servicio</span>
                  <span className="font-mono tabular-nums text-zinc-200">
                    {formatARS(pricing.base)}
                  </span>
                </div>
                {pricing.surcharge > 0 && (
                  <div className="flex items-center justify-between text-zinc-400">
                    <span>Recargo tarjeta ({db.config.cardSurchargePercent}%)</span>
                    <span className="font-mono tabular-nums text-amber-400">
                      +{formatARS(pricing.surcharge)}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between">
                  <span className="font-medium text-[#F4F4F5]">Total estimado</span>
                  <span className="font-mono text-xl font-semibold tabular-nums text-[#D4AF37]">
                    {formatARS(pricing.total)}
                  </span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </section>

      {/* Footer con Redes Sociales Ilustrativas */}
      <footer className="border-t border-white/[0.08] bg-[#0E0E10]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <span className="font-serif text-lg font-semibold text-[#F4F4F5]">
              Studio Barber AJC
            </span>
            <p className="text-xs text-zinc-400 mt-1">
              Lunes a Sábados · 10:00 a 21:00 hs · Domingos cerrado
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-2.5">
            <span className="text-xs text-zinc-400">Seguinos en nuestras redes</span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleIllustrativeSocialClick('Instagram')}
                aria-label="Instagram de Studio Barber AJC"
                title="Instagram (Ilustrativo)"
                className="w-11 h-11 rounded-xl bg-[#18181B] border border-white/10 hover:border-[#D4AF37]/60 text-zinc-300 hover:text-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Instagram className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleIllustrativeSocialClick('WhatsApp')}
                aria-label="WhatsApp de Studio Barber AJC"
                title="WhatsApp (Ilustrativo)"
                className="w-11 h-11 rounded-xl bg-[#18181B] border border-white/10 hover:border-[#D4AF37]/60 text-zinc-300 hover:text-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleIllustrativeSocialClick('Facebook')}
                aria-label="Facebook de Studio Barber AJC"
                title="Facebook (Ilustrativo)"
                className="w-11 h-11 rounded-xl bg-[#18181B] border border-white/10 hover:border-[#D4AF37]/60 text-zinc-300 hover:text-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => handleIllustrativeSocialClick('TikTok')}
                aria-label="TikTok de Studio Barber AJC"
                title="TikTok (Ilustrativo)"
                className="w-11 h-11 rounded-xl bg-[#18181B] border border-white/10 hover:border-[#D4AF37]/60 text-zinc-300 hover:text-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => handleIllustrativeSocialClick('Compartir enlace')}
                aria-label="Compartir Studio Barber AJC"
                title="Compartir (Ilustrativo)"
                className="w-11 h-11 rounded-xl bg-[#18181B] border border-white/10 hover:border-[#D4AF37]/60 text-zinc-300 hover:text-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
