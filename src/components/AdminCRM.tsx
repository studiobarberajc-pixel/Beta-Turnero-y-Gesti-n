import React, { useMemo, useState } from 'react';
import { MessageCircle, Search, Users } from 'lucide-react';
import { useBarberStore } from '../store/BarberContext';
import { PaymentMethod } from '../types';
import {
  formatARS,
  formatDateES,
  getPaymentMethodLabel,
  sanitizeWhatsAppUrl,
} from '../utils/formatters';
import { parseLocalDate } from '../utils/scheduling';

interface CustomerRecord {
  emailKey: string;
  name: string;
  email: string;
  phone: string;
  visitsCount: number;
  lastVisitDate: string;
  avgFrequencyDays: number | null;
  preferredPayment: PaymentMethod;
  totalSpent: number;
}

export const AdminCRM: React.FC = () => {
  const { db } = useBarberStore();
  const [searchQuery, setSearchQuery] = useState('');

  const customers = useMemo<CustomerRecord[]>(() => {
    const grouped = new Map<
      string,
      {
        name: string;
        email: string;
        phone: string;
        completedDates: string[];
        allDates: string[];
        paymentCounts: Record<PaymentMethod, number>;
        totalSpent: number;
      }
    >();

    for (const apt of db.appointments) {
      if (apt.status === 'Cancelado') continue;
      const emailNorm = (apt.clientEmail || '').trim().toLowerCase();
      const key = emailNorm || `tel:${apt.clientPhone.replace(/\D/g, '')}`;
      if (!key) continue;

      let entry = grouped.get(key);
      if (!entry) {
        entry = {
          name: apt.clientName,
          email: emailNorm || 'Sin correo',
          phone: apt.clientPhone,
          completedDates: [],
          allDates: [],
          paymentCounts: { efectivo: 0, transferencia: 0, tarjeta: 0 },
          totalSpent: 0,
        };
        grouped.set(key, entry);
      }

      // Update latest contact metadata
      entry.name = apt.clientName;
      if (apt.clientPhone) entry.phone = apt.clientPhone;

      entry.allDates.push(apt.date);
      entry.paymentCounts[apt.paymentMethod] += 1;

      if (apt.status === 'Realizado') {
        entry.completedDates.push(apt.date);
        entry.totalSpent += apt.totalAmount;
      }
    }

    const result: CustomerRecord[] = [];
    for (const [emailKey, entry] of grouped.entries()) {
      const relevantDates =
        entry.completedDates.length > 0 ? entry.completedDates : entry.allDates;
      const sortedDates = [...relevantDates].sort((a, b) => a.localeCompare(b));
      const lastVisitDate = sortedDates[sortedDates.length - 1] ?? '';

      let avgFrequencyDays: number | null = null;
      if (sortedDates.length >= 2) {
        const firstMs = parseLocalDate(sortedDates[0]).getTime();
        const lastMs = parseLocalDate(sortedDates[sortedDates.length - 1]).getTime();
        const diffDays = Math.max(0, Math.round((lastMs - firstMs) / (1000 * 60 * 60 * 24)));
        avgFrequencyDays = Math.max(1, Math.round(diffDays / (sortedDates.length - 1)));
      }

      const preferredPayment = (
        Object.entries(entry.paymentCounts) as Array<[PaymentMethod, number]>
      ).sort((a, b) => b[1] - a[1])[0][0];

      result.push({
        emailKey,
        name: entry.name,
        email: entry.email,
        phone: entry.phone,
        visitsCount: entry.completedDates.length,
        lastVisitDate,
        avgFrequencyDays,
        preferredPayment,
        totalSpent: entry.totalSpent,
      });
    }

    return result.sort((a, b) => {
      if (b.totalSpent !== a.totalSpent) return b.totalSpent - a.totalSpent;
      return b.visitsCount - a.visitsCount;
    });
  }, [db.appointments]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [customers, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F4F4F5]">
            Base de Datos y Fidelización (CRM)
          </h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Clientes agrupados automáticamente por correo electrónico con cálculo de
            recurrencia y gasto histórico.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre, email o teléfono..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-[#18181B] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5] placeholder:text-zinc-500"
          />
        </div>
      </div>

      <div className="rounded-2xl bg-[#18181B] border border-white/[0.08] overflow-hidden">
        {filteredCustomers.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="w-7 h-7 text-zinc-500 mx-auto" />
            <p className="font-serif text-lg text-[#F4F4F5]">
              No se encontraron clientes
            </p>
            <p className="text-sm text-zinc-400">
              Probá limpiando el filtro de búsqueda o registrando nuevos turnos.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-medium text-zinc-400 bg-[#141416]">
                  <th className="py-3.5 px-5">Cliente</th>
                  <th className="py-3.5 px-4">Correo Electrónico</th>
                  <th className="py-3.5 px-4">Teléfono</th>
                  <th className="py-3.5 px-4 text-right">Visitas</th>
                  <th className="py-3.5 px-4">Última Visita</th>
                  <th className="py-3.5 px-4">Frecuencia Promedio</th>
                  <th className="py-3.5 px-4">Pago Preferido</th>
                  <th className="py-3.5 px-5 text-right">Total Gastado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {filteredCustomers.map((c) => (
                  <tr
                    key={c.emailKey}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3.5 px-5 font-medium text-[#F4F4F5] whitespace-nowrap">
                      {c.name}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-300">{c.email}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <a
                        href={sanitizeWhatsAppUrl(c.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-mono text-xs text-emerald-400 hover:text-emerald-300 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{c.phone}</span>
                      </a>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-200">
                      {c.visitsCount}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-zinc-300 whitespace-nowrap">
                      {c.lastVisitDate ? formatDateES(c.lastVisitDate, 'short') : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-300 whitespace-nowrap">
                      {c.avgFrequencyDays !== null ? (
                        <span className="font-mono tabular-nums text-[#E5C158]">
                          Cada {c.avgFrequencyDays} {c.avgFrequencyDays === 1 ? 'día' : 'días'}
                        </span>
                      ) : (
                        <span className="text-zinc-500">
                          {c.visitsCount === 0 ? 'Turno en curso' : 'Primera visita'}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-300 whitespace-nowrap">
                      {getPaymentMethodLabel(c.preferredPayment)}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold tabular-nums text-[#D4AF37] whitespace-nowrap">
                      {formatARS(c.totalSpent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
