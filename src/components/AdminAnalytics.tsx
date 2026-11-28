import React, { useMemo, useState } from 'react';
import { Banknote, CreditCard, Landmark, Scissors, TrendingUp, UserX } from 'lucide-react';
import { useBarberStore } from '../store/BarberContext';
import { formatARS } from '../utils/formatters';

type PeriodFilter = 'current_month' | 'previous_month' | 'all_time';

function getMonthPrefix(offsetMonths = 0): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`;
}

export const AdminAnalytics: React.FC = () => {
  const { db } = useBarberStore();

  const [period, setPeriod] = useState<PeriodFilter>('current_month');
  const [barberFilter, setBarberFilter] = useState<string>('all');

  const currentMonthPrefix = useMemo(() => getMonthPrefix(0), []);
  const prevMonthPrefix = useMemo(() => getMonthPrefix(-1), []);

  const scopedAppointments = useMemo(() => {
    return db.appointments.filter((apt) => {
      if (period === 'current_month' && !apt.date.startsWith(currentMonthPrefix)) {
        return false;
      }
      if (period === 'previous_month' && !apt.date.startsWith(prevMonthPrefix)) {
        return false;
      }
      if (barberFilter !== 'all' && apt.barberId !== barberFilter) {
        return false;
      }
      return true;
    });
  }, [db.appointments, period, barberFilter, currentMonthPrefix, prevMonthPrefix]);

  const metrics = useMemo(() => {
    const completed = scopedAppointments.filter((a) => a.status === 'Realizado');
    const noShows = scopedAppointments.filter((a) => a.status === 'Ausente');

    const totalRevenue = completed.reduce((sum, a) => sum + a.totalAmount, 0);
    const completedCount = completed.length;
    const averageTicket = completedCount > 0 ? totalRevenue / completedCount : 0;

    const attendanceDenominator = completedCount + noShows.length;
    const noShowRate =
      attendanceDenominator > 0 ? (noShows.length / attendanceDenominator) * 100 : 0;

    const paymentBreakdown = {
      efectivo: { count: 0, total: 0 },
      transferencia: { count: 0, total: 0 },
      tarjeta: { count: 0, total: 0 },
    };

    for (const apt of completed) {
      paymentBreakdown[apt.paymentMethod].count += 1;
      paymentBreakdown[apt.paymentMethod].total += apt.totalAmount;
    }

    const barberPerformance = db.barbers.map((barber) => {
      const barberCompleted = completed.filter((a) => a.barberId === barber.id);
      const barberNoShows = noShows.filter((a) => a.barberId === barber.id);
      const revenue = barberCompleted.reduce((sum, a) => sum + a.totalAmount, 0);
      const count = barberCompleted.length;
      return {
        id: barber.id,
        name: barber.name,
        specialty: barber.specialty,
        active: barber.active,
        completedCount: count,
        noShowCount: barberNoShows.length,
        revenue,
        avgTicket: count > 0 ? revenue / count : 0,
      };
    });

    return {
      totalRevenue,
      completedCount,
      averageTicket,
      noShowRate,
      noShowCount: noShows.length,
      paymentBreakdown,
      barberPerformance,
    };
  }, [scopedAppointments, db.barbers]);

  const paymentRows = [
    {
      key: 'efectivo' as const,
      label: 'Efectivo',
      icon: <Banknote className="w-4 h-4 text-emerald-400" />,
      barColor: 'bg-emerald-500',
    },
    {
      key: 'transferencia' as const,
      label: 'Transferencia Bancaria',
      icon: <Landmark className="w-4 h-4 text-sky-400" />,
      barColor: 'bg-sky-500',
    },
    {
      key: 'tarjeta' as const,
      label: 'Tarjeta (Débito/Crédito)',
      icon: <CreditCard className="w-4 h-4 text-[#D4AF37]" />,
      barColor: 'bg-[#D4AF37]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F4F4F5]">
            Estadísticas y Finanzas
          </h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Facturación real basada exclusivamente en turnos marcados como Realizados.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#18181B] border border-white/[0.08]">
            {[
              { id: 'current_month' as const, label: 'Mes actual' },
              { id: 'previous_month' as const, label: 'Mes anterior' },
              { id: 'all_time' as const, label: 'Histórico' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPeriod(item.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  period === item.id
                    ? 'bg-[#D4AF37] text-[#121212] font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <select
            value={barberFilter}
            onChange={(e) => setBarberFilter(e.target.value)}
            aria-label="Filtrar estadísticas por barbero"
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#18181B] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5]"
          >
            <option value="all">Todos los barberos</option>
            {db.barbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 Main KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#18181B] border border-white/[0.08] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Total Facturado</span>
            <TrendingUp className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#D4AF37]">
            {formatARS(metrics.totalRevenue)}
          </div>
          <p className="text-xs text-zinc-500">Pesos Argentinos (ARS)</p>
        </div>

        <div className="rounded-2xl bg-[#18181B] border border-white/[0.08] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Cortes Realizados</span>
            <Scissors className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#F4F4F5]">
            {metrics.completedCount}
          </div>
          <p className="text-xs text-zinc-500">Servicios finalizados en el período</p>
        </div>

        <div className="rounded-2xl bg-[#18181B] border border-white/[0.08] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Ticket Promedio</span>
            <Banknote className="w-4 h-4 text-sky-400" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#F4F4F5]">
            {formatARS(metrics.averageTicket)}
          </div>
          <p className="text-xs text-zinc-500">Ingreso medio por servicio</p>
        </div>

        <div className="rounded-2xl bg-[#18181B] border border-white/[0.08] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Tasa de Ausentismo</span>
            <UserX className="w-4 h-4 text-orange-400" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#F4F4F5]">
            {metrics.noShowRate.toFixed(1)}%
          </div>
          <p className="text-xs text-zinc-500 font-mono tabular-nums">
            {metrics.noShowCount} ausente{metrics.noShowCount === 1 ? '' : 's'} registrado
            {metrics.noShowCount === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Payment Breakdown + Barber Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Payment Method Breakdown */}
        <div className="lg:col-span-5 rounded-2xl bg-[#18181B] border border-white/[0.08] p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#F4F4F5]">
              Desglose por Forma de Pago
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Distribución de ingresos según medio elegido por el cliente.
            </p>
          </div>

          <div className="space-y-4">
            {paymentRows.map((row) => {
              const data = metrics.paymentBreakdown[row.key];
              const percentage =
                metrics.totalRevenue > 0
                  ? Math.round((data.total / metrics.totalRevenue) * 100)
                  : 0;

              return (
                <div key={row.key} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2 text-zinc-200 font-medium">
                      {row.icon}
                      <span>{row.label}</span>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className="text-[#F4F4F5] font-semibold">
                        {formatARS(data.total)}
                      </span>
                      <span className="text-xs text-zinc-400 ml-2">({percentage}%)</span>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-[#121212] overflow-hidden border border-white/[0.04]">
                    <div
                      className={`h-full rounded-full ${row.barColor} transition-all duration-300`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <div className="text-xs text-zinc-500 font-mono tabular-nums">
                    {data.count} {data.count === 1 ? 'operación' : 'operaciones'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Barber Performance Table */}
        <div className="lg:col-span-7 rounded-2xl bg-[#18181B] border border-white/[0.08] overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-white/[0.08]">
            <h3 className="font-serif text-xl font-semibold text-[#F4F4F5]">
              Rendimiento por Barbero
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Comparativa de servicios realizados y facturación generada.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-medium text-zinc-400 bg-[#141416]">
                  <th className="py-3 px-5">Barbero</th>
                  <th className="py-3 px-4 text-right">Realizados</th>
                  <th className="py-3 px-4 text-right">Ausentes</th>
                  <th className="py-3 px-4 text-right">Ticket Prom.</th>
                  <th className="py-3 px-5 text-right">Total Generado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {metrics.barberPerformance.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-[#F4F4F5]">{row.name}</div>
                      <div className="text-xs text-zinc-400">{row.specialty}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-200">
                      {row.completedCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-400">
                      {row.noShowCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-300">
                      {formatARS(row.avgTicket)}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold tabular-nums text-[#D4AF37]">
                      {formatARS(row.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
