export type UserRole = 'client' | 'barber' | 'admin';

export type PaymentMethod = 'efectivo' | 'transferencia' | 'tarjeta';

export type AppointmentStatus =
  | 'Solicitado'
  | 'Confirmado'
  | 'Realizado'
  | 'Ausente'
  | 'Cancelado';

export interface Service {
  id: string;
  name: string;
  durationMinutes: number;
  price: number;
  active: boolean;
  description?: string;
}

export interface Barber {
  id: string;
  name: string;
  specialty: string;
  active: boolean;
  avatarUrl?: string;
}

export interface Appointment {
  id: string;
  code: string;
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  barberId: string;
  barberName: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  paymentMethod: PaymentMethod;
  baseAmount: number;
  surchargeAmount: number;
  totalAmount: number;
  receiptImageBase64?: string;
  status: AppointmentStatus;
  isWalkIn?: boolean;
  notes?: string;
  createdAt: string;
}

export interface BusinessConfig {
  cardSurchargePercent: number;
  bankAlias: string;
  bankCbu: string;
  bankHolder: string;
}

export interface AppDatabase {
  services: Service[];
  barbers: Barber[];
  appointments: Appointment[];
  config: BusinessConfig;
  version: number;
}

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}
