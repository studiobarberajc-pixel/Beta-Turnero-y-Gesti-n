import React, { useState } from 'react';
import { BarChart3, CalendarDays, Settings, Users } from 'lucide-react';
import { AdminAnalytics } from './AdminAnalytics';
import { AdminCRM } from './AdminCRM';
import { AdminSettings } from './AdminSettings';
import { AgendaView } from './AgendaView';

type AdminTab = 'agenda' | 'analytics' | 'crm' | 'settings';

export const AdminDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AdminTab>('agenda');

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    {
      id: 'agenda',
      label: 'Agenda Completa',
      icon: <CalendarDays className="w-4 h-4" />,
    },
    {
      id: 'analytics',
      label: 'Estadísticas y Finanzas',
      icon: <BarChart3 className="w-4 h-4" />,
    },
    {
      id: 'crm',
      label: 'Clientes y CRM',
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'settings',
      label: 'Configuración',
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Internal Navigation Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#18181B] border border-white/[0.08] overflow-x-auto">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-fit inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#D4AF37] text-[#121212] font-semibold'
                  : 'text-zinc-400 hover:text-[#F4F4F5] hover:bg-white/[0.04]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'agenda' && <AgendaView isAdmin={true} />}
        {activeTab === 'analytics' && <AdminAnalytics />}
        {activeTab === 'crm' && <AdminCRM />}
        {activeTab === 'settings' && <AdminSettings />}
      </div>
    </div>
  );
};
