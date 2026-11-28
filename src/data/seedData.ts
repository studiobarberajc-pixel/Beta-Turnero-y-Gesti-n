import { AppDatabase, Appointment, Barber, BusinessConfig, Service } from '../types';
import { getNextAvailableDate, getTodayDateString, parseLocalDate, toDateString } from '../utils/scheduling';

// Lightweight clean SVG receipt preview encoded as data URI for seeded Transfer appointments
export const SAMPLE_TRANSFER_RECEIPT_DATA_URI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="420" height="540" viewBox="0 0 420 540">
  <rect width="420" height="540" fill="#18181B"/>
  <rect x="20" y="20" width="380" height="500" rx="12" fill="#222226" stroke="#D4AF37" stroke-opacity="0.45"/>
  <text x="210" y="68" text-anchor="middle" fill="#D4AF37" font-family="Georgia, serif" font-size="20" font-weight="bold">COMPROBANTE DE TRANSFERENCIA</text>
  <line x1="48" y1="90" x2="372" y2="90" stroke="#3F3F46"/>
  <text x="48" y="132" fill="#A1A1AA" font-family="sans-serif" font-size="13">ESTADO DE OPERACIÓN</text>
  <text x="48" y="156" fill="#34D399" font-family="sans-serif" font-size="16" font-weight="bold">Transferencia Aprobada</text>
  <text x="48" y="205" fill="#A1A1AA" font-family="sans-serif" font-size="13">DESTINATARIO</text>
  <text x="48" y="229" fill="#F4F4F5" font-family="sans-serif" font-size="15" font-weight="bold">Studio Barber AJC S.A.</text>
  <text x="48" y="250" fill="#A1A1AA" font-family="monospace" font-size="12">Alias: STUDIO.BARBER.AJC</text>
  <text x="48" y="295" fill="#A1A1AA" font-family="sans-serif" font-size="13">IMPORTE TRANSFERIDO</text>
  <text x="48" y="328" fill="#F4F4F5" font-family="monospace" font-size="26" font-weight="bold">$18.000,00 ARS</text>
  <line x1="48" y1="362" x2="372" y2="362" stroke="#3F3F46"/>
  <text x="48" y="396" fill="#A1A1AA" font-family="sans-serif" font-size="12">N° DE OPERACIÓN COELSA</text>
  <text x="48" y="418" fill="#E4E4E7" font-family="monospace" font-size="14">AJC-984120-2026-ARS</text>
  <text x="48" y="460" fill="#71717A" font-family="sans-serif" font-size="11">Comprobante digital de demostración · Red Bancaria ARS</text>
</svg>
`);

export const DEFAULT_CONFIG: BusinessConfig = {
  cardSurchargePercent: 10,
  bankAlias: 'STUDIO.BARBER.AJC',
  bankCbu: '0000003100084920174523',
  bankHolder: 'Studio Barber AJC S.A.',
};

export const INITIAL_BARBERS: Barber[] = [
  {
    id: 'barber-1',
    name: 'Barbero Jefe (Agustín)',
    specialty: 'Corte Clásico, Tijera y Navaja',
    active: true,
    avatarUrl: '/src/assets/images/barber_chief_portrait_1795659394522.jpg',
  },
  {
    id: 'barber-2',
    name: 'Barbero 2 (Mateo)',
    specialty: 'Skin Fade y Ritual de Barba',
    active: true,
    avatarUrl: '/src/assets/images/barber_senior_portrait_1795659393399.jpg',
  },
];

export const INITIAL_SERVICES: Service[] = [
  {
    id: 'srv-corte',
    name: 'Corte',
    durationMinutes: 40,
    price: 12000,
    active: true,
    description: 'Asesoramiento de imagen, corte a tijera o máquina, perfilado con navaja y lavado final.',
  },
  {
    id: 'srv-corte-barba',
    name: 'Corte y Barba',
    durationMinutes: 60,
    price: 18000,
    active: true,
    description: 'Servicio integral de corte de autor combinado con perfilado completo de barba y toalla caliente.',
  },
  {
    id: 'srv-ritual-barba',
    name: 'Ritual de Barba',
    durationMinutes: 45,
    price: 10000,
    active: true,
    description: 'Afeitado tradicional con toalla tibia, aceites esenciales, navaja y bálsamo hidratante.',
  },
];

/**
 * Picks valid non-Sunday dates within the current month so seed appointments
 * always populate both "Current Month" statistics and Today's agenda cleanly.
 */
function pickValidMonthDates(): {
  d1: string;
  d2: string;
  d3: string;
  d4: string;
  todayOrNext: string;
} {
  const todayStr = getTodayDateString();
  const todayDate = parseLocalDate(todayStr);
  const year = todayDate.getFullYear();
  const month = todayDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const validDaysInMonth: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const candidate = new Date(year, month, day);
    if (candidate.getDay() !== 0) {
      validDaysInMonth.push(toDateString(candidate));
    }
  }

  const todayOrNext = getNextAvailableDate(todayStr);
  const pastOrEarlyPool = validDaysInMonth.filter((d) => d < todayOrNext);
  const pool = pastOrEarlyPool.length >= 4 ? pastOrEarlyPool : validDaysInMonth;

  const getFromPool = (idx: number) => pool[Math.min(idx, pool.length - 1)];

  return {
    d1: getFromPool(0),
    d2: getFromPool(Math.min(2, pool.length - 1)),
    d3: getFromPool(Math.min(5, pool.length - 1)),
    d4: getFromPool(Math.max(0, pool.length - 2)),
    todayOrNext,
  };
}

export function createSeedDatabase(): AppDatabase {
  const { d1, d2, d3, d4, todayOrNext } = pickValidMonthDates();

  const appointments: Appointment[] = [
    {
      id: 'apt-seed-1',
      code: 'AJC-1041',
      serviceId: 'srv-corte',
      serviceName: 'Corte',
      durationMinutes: 40,
      barberId: 'barber-1',
      barberName: 'Barbero Jefe (Agustín)',
      date: d1,
      startTime: '11:00',
      endTime: '11:40',
      clientName: 'Lucas Pereyra',
      clientEmail: 'lucas.pereyra@gmail.com',
      clientPhone: '11 5842-9012',
      paymentMethod: 'efectivo',
      baseAmount: 12000,
      surchargeAmount: 0,
      totalAmount: 12000,
      status: 'Realizado',
      createdAt: `${d1}T10:15:00.000Z`,
    },
    {
      id: 'apt-seed-2',
      code: 'AJC-1042',
      serviceId: 'srv-corte-barba',
      serviceName: 'Corte y Barba',
      durationMinutes: 60,
      barberId: 'barber-2',
      barberName: 'Barbero 2 (Mateo)',
      date: d2,
      startTime: '16:00',
      endTime: '17:00',
      clientName: 'Santiago Benítez',
      clientEmail: 'santiago.benitez@outlook.com',
      clientPhone: '11 4920-3318',
      paymentMethod: 'transferencia',
      baseAmount: 18000,
      surchargeAmount: 0,
      totalAmount: 18000,
      receiptImageBase64: SAMPLE_TRANSFER_RECEIPT_DATA_URI,
      status: 'Realizado',
      createdAt: `${d2}T14:20:00.000Z`,
    },
    {
      id: 'apt-seed-3',
      code: 'AJC-1043',
      serviceId: 'srv-corte-barba',
      serviceName: 'Corte y Barba',
      durationMinutes: 60,
      barberId: 'barber-1',
      barberName: 'Barbero Jefe (Agustín)',
      date: d3,
      startTime: '18:00',
      endTime: '19:00',
      clientName: 'Lucas Pereyra',
      clientEmail: 'lucas.pereyra@gmail.com',
      clientPhone: '11 5842-9012',
      paymentMethod: 'tarjeta',
      baseAmount: 18000,
      surchargeAmount: 1800,
      totalAmount: 19800,
      status: 'Realizado',
      createdAt: `${d3}T12:00:00.000Z`,
    },
    {
      id: 'apt-seed-4',
      code: 'AJC-1044',
      serviceId: 'srv-ritual-barba',
      serviceName: 'Ritual de Barba',
      durationMinutes: 45,
      barberId: 'barber-2',
      barberName: 'Barbero 2 (Mateo)',
      date: d4,
      startTime: '15:00',
      endTime: '15:45',
      clientName: 'Martín Gómez',
      clientEmail: 'martin.gomez@gmail.com',
      clientPhone: '11 6311-4490',
      paymentMethod: 'efectivo',
      baseAmount: 10000,
      surchargeAmount: 0,
      totalAmount: 10000,
      status: 'Ausente',
      createdAt: `${d4}T11:30:00.000Z`,
    },
    {
      id: 'apt-seed-5',
      code: 'AJC-1045',
      serviceId: 'srv-corte-barba',
      serviceName: 'Corte y Barba',
      durationMinutes: 60,
      barberId: 'barber-1',
      barberName: 'Barbero Jefe (Agustín)',
      date: todayOrNext,
      startTime: '18:00',
      endTime: '19:00',
      clientName: 'Federico Álvarez',
      clientEmail: 'fede.alvarez@gmail.com',
      clientPhone: '11 5190-7741',
      paymentMethod: 'transferencia',
      baseAmount: 18000,
      surchargeAmount: 0,
      totalAmount: 18000,
      receiptImageBase64: SAMPLE_TRANSFER_RECEIPT_DATA_URI,
      status: 'Solicitado',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'apt-seed-6',
      code: 'AJC-1046',
      serviceId: 'srv-corte',
      serviceName: 'Corte',
      durationMinutes: 40,
      barberId: 'barber-2',
      barberName: 'Barbero 2 (Mateo)',
      date: todayOrNext,
      startTime: '19:30',
      endTime: '20:10',
      clientName: 'Nicolás Sosa',
      clientEmail: 'nico.sosa@yahoo.com.ar',
      clientPhone: '11 6702-1198',
      paymentMethod: 'efectivo',
      baseAmount: 12000,
      surchargeAmount: 0,
      totalAmount: 12000,
      status: 'Confirmado',
      createdAt: new Date().toISOString(),
    },
  ];

  return {
    services: INITIAL_SERVICES,
    barbers: INITIAL_BARBERS,
    appointments,
    config: DEFAULT_CONFIG,
    version: 1,
  };
}
