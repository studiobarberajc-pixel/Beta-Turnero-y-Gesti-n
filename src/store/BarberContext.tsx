import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createSeedDatabase } from '../data/seedData';
import {
  AppDatabase,
  Appointment,
  AppointmentStatus,
  Barber,
  BusinessConfig,
  Service,
  ToastMessage,
  ToastType,
  UserRole,
} from '../types';

const STORAGE_KEY = 'studio_barber_ajc_db_v1';
const PIN_BARBER = '942001';
const PIN_ADMIN = '202694';

interface BarberContextValue {
  db: AppDatabase;
  role: UserRole;
  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastType) => void;
  dismissToast: (id: string) => void;
  authenticateWithPin: (pin: string) => UserRole | null;
  logout: () => void;
  addAppointment: (apt: Omit<Appointment, 'id' | 'code' | 'createdAt'>) => Appointment;
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  updateAppointment: (id: string, patch: Partial<Appointment>) => void;
  deleteAppointment: (id: string) => void;
  addService: (service: Omit<Service, 'id'>) => void;
  updateService: (id: string, patch: Partial<Service>) => void;
  deleteService: (id: string) => void;
  addBarber: (barber: Omit<Barber, 'id'>) => void;
  updateBarber: (id: string, patch: Partial<Barber>) => void;
  deleteBarber: (id: string) => void;
  updateConfig: (patch: Partial<BusinessConfig>) => void;
  restoreSeedData: () => void;
  exportBackupJson: () => string;
  importBackupJson: (jsonString: string) => boolean;
}

const BarberContext = createContext<BarberContextValue | null>(null);

function loadInitialDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedDatabase();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as AppDatabase;
    if (
      !parsed ||
      !Array.isArray(parsed.services) ||
      !Array.isArray(parsed.barbers) ||
      !Array.isArray(parsed.appointments) ||
      !parsed.config
    ) {
      const seed = createSeedDatabase();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    return createSeedDatabase();
  }
}

export const BarberProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabase>(() => loadInitialDatabase());
  const [role, setRole] = useState<UserRole>('client');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Handle storage quota edge case silently without crashing
    }
  }, [db]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  const authenticateWithPin = useCallback(
    (pin: string): UserRole | null => {
      if (pin === PIN_BARBER) {
        setRole('barber');
        showToast('Acceso concedido: Panel Operativo de Barberos', 'success');
        return 'barber';
      }
      if (pin === PIN_ADMIN) {
        setRole('admin');
        showToast('Acceso concedido: Panel Maestro de Administración', 'success');
        return 'admin';
      }
      showToast('PIN incorrecto', 'error');
      return null;
    },
    [showToast]
  );

  const logout = useCallback(() => {
    setRole('client');
    showToast('Sesión cerrada · Volviste al portal cliente', 'info');
  }, [showToast]);

  const addAppointment = useCallback(
    (aptInput: Omit<Appointment, 'id' | 'code' | 'createdAt'>): Appointment => {
      const nextNum = 1040 + db.appointments.length + Math.floor(Math.random() * 50 + 1);
      const newAppointment: Appointment = {
        ...aptInput,
        id: `apt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: `AJC-${nextNum}`,
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => ({
        ...prev,
        appointments: [...prev.appointments, newAppointment],
      }));
      return newAppointment;
    },
    [db.appointments.length]
  );

  const updateAppointmentStatus = useCallback(
    (id: string, status: AppointmentStatus) => {
      setDb((prev) => ({
        ...prev,
        appointments: prev.appointments.map((apt) =>
          apt.id === id ? { ...apt, status } : apt
        ),
      }));
      const messages: Record<AppointmentStatus, string> = {
        Solicitado: 'Turno marcado como solicitado',
        Confirmado: 'Turno confirmado',
        Realizado: 'Servicio marcado como realizado',
        Ausente: 'Cliente registrado como ausente',
        Cancelado: 'Turno cancelado · Horario liberado',
      };
      const toastTypes: Record<AppointmentStatus, ToastType> = {
        Solicitado: 'info',
        Confirmado: 'success',
        Realizado: 'success',
        Ausente: 'warning',
        Cancelado: 'info',
      };
      showToast(messages[status], toastTypes[status]);
    },
    [showToast]
  );

  const updateAppointment = useCallback(
    (id: string, patch: Partial<Appointment>) => {
      setDb((prev) => ({
        ...prev,
        appointments: prev.appointments.map((apt) =>
          apt.id === id ? { ...apt, ...patch } : apt
        ),
      }));
      showToast('Turno actualizado', 'success');
    },
    [showToast]
  );

  const deleteAppointment = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        appointments: prev.appointments.filter((apt) => apt.id !== id),
      }));
      showToast('Registro de turno eliminado', 'info');
    },
    [showToast]
  );

  const addService = useCallback(
    (service: Omit<Service, 'id'>) => {
      const newService: Service = {
        ...service,
        id: `srv-${Date.now()}`,
      };
      setDb((prev) => ({
        ...prev,
        services: [...prev.services, newService],
      }));
      showToast('Servicio agregado al catálogo', 'success');
    },
    [showToast]
  );

  const updateService = useCallback(
    (id: string, patch: Partial<Service>) => {
      setDb((prev) => ({
        ...prev,
        services: prev.services.map((srv) => (srv.id === id ? { ...srv, ...patch } : srv)),
      }));
      showToast('Servicio actualizado', 'success');
    },
    [showToast]
  );

  const deleteService = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        services: prev.services.filter((srv) => srv.id !== id),
      }));
      showToast('Servicio eliminado', 'info');
    },
    [showToast]
  );

  const addBarber = useCallback(
    (barber: Omit<Barber, 'id'>) => {
      const newBarber: Barber = {
        ...barber,
        id: `barber-${Date.now()}`,
      };
      setDb((prev) => ({
        ...prev,
        barbers: [...prev.barbers, newBarber],
      }));
      showToast('Barbero incorporado al equipo', 'success');
    },
    [showToast]
  );

  const updateBarber = useCallback(
    (id: string, patch: Partial<Barber>) => {
      setDb((prev) => ({
        ...prev,
        barbers: prev.barbers.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      }));
      showToast('Datos del barbero actualizados', 'success');
    },
    [showToast]
  );

  const deleteBarber = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        barbers: prev.barbers.filter((b) => b.id !== id),
      }));
      showToast('Barbero dado de baja', 'info');
    },
    [showToast]
  );

  const updateConfig = useCallback(
    (patch: Partial<BusinessConfig>) => {
      setDb((prev) => ({
        ...prev,
        config: { ...prev.config, ...patch },
      }));
      showToast('Configuración de pagos actualizada', 'success');
    },
    [showToast]
  );

  const restoreSeedData = useCallback(() => {
    const fresh = createSeedDatabase();
    setDb(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    showToast('Datos de prueba restaurados correctamente', 'success');
  }, [showToast]);

  const exportBackupJson = useCallback(() => {
    return JSON.stringify(db, null, 2);
  }, [db]);

  const importBackupJson = useCallback(
    (jsonString: string): boolean => {
      try {
        const parsed = JSON.parse(jsonString) as AppDatabase;
        if (
          !parsed ||
          !Array.isArray(parsed.services) ||
          !Array.isArray(parsed.barbers) ||
          !Array.isArray(parsed.appointments) ||
          !parsed.config
        ) {
          showToast('El archivo JSON no tiene un formato válido de Studio Barber AJC', 'error');
          return false;
        }
        setDb(parsed);
        showToast('Respaldo JSON importado con éxito', 'success');
        return true;
      } catch {
        showToast('Error al leer el archivo JSON', 'error');
        return false;
      }
    },
    [showToast]
  );

  return (
    <BarberContext.Provider
      value={{
        db,
        role,
        toasts,
        showToast,
        dismissToast,
        authenticateWithPin,
        logout,
        addAppointment,
        updateAppointmentStatus,
        updateAppointment,
        deleteAppointment,
        addService,
        updateService,
        deleteService,
        addBarber,
        updateBarber,
        deleteBarber,
        updateConfig,
        restoreSeedData,
        exportBackupJson,
        importBackupJson,
      }}
    >
      {children}
    </BarberContext.Provider>
  );
};

export function useBarberStore(): BarberContextValue {
  const ctx = useContext(BarberContext);
  if (!ctx) {
    throw new Error('useBarberStore debe usarse dentro de BarberProvider');
  }
  return ctx;
}
