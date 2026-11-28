import React, { useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AgendaView } from './components/AgendaView';
import { ClientPortal } from './components/ClientPortal';
import { Header } from './components/Header';
import { PinModal } from './components/PinModal';
import { ToastContainer } from './components/ToastContainer';
import { BarberProvider, useBarberStore } from './store/BarberContext';

const MainShell: React.FC = () => {
  const { role } = useBarberStore();
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#121212] text-[#F4F4F5] flex flex-col">
      <Header onOpenPinModal={() => setIsPinModalOpen(true)} />

      <main className="flex-1">
        {role === 'client' && <ClientPortal />}

        {role === 'barber' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <AgendaView isAdmin={false} />
          </div>
        )}

        {role === 'admin' && <AdminDashboard />}
      </main>

      <PinModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
      />

      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <BarberProvider>
      <MainShell />
    </BarberProvider>
  );
}
