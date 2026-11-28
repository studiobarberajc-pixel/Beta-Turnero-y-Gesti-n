import React, { useEffect, useState } from 'react';
import {
  Check,
  DatabaseBackup,
  Download,
  Edit3,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useBarberStore } from '../store/BarberContext';
import { Service } from '../types';
import { formatARS } from '../utils/formatters';

export const AdminSettings: React.FC = () => {
  const {
    db,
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
    showToast,
  } = useBarberStore();

  // New Service Form
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceDuration, setNewServiceDuration] = useState('45');
  const [newServicePrice, setNewServicePrice] = useState('14000');
  const [newServiceDesc, setNewServiceDesc] = useState('');

  // Editing Service
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [editSrvName, setEditSrvName] = useState('');
  const [editSrvDuration, setEditSrvDuration] = useState('');
  const [editSrvPrice, setEditSrvPrice] = useState('');

  // New Barber Form
  const [newBarberName, setNewBarberName] = useState('');
  const [newBarberSpecialty, setNewBarberSpecialty] = useState('');

  // Payment Config
  const [cardSurcharge, setCardSurcharge] = useState(String(db.config.cardSurchargePercent));
  const [bankAlias, setBankAlias] = useState(db.config.bankAlias);
  const [bankCbu, setBankCbu] = useState(db.config.bankCbu);
  const [bankHolder, setBankHolder] = useState(db.config.bankHolder);

  const [confirmRestore, setConfirmRestore] = useState(false);

  useEffect(() => {
    setCardSurcharge(String(db.config.cardSurchargePercent));
    setBankAlias(db.config.bankAlias);
    setBankCbu(db.config.bankCbu);
    setBankHolder(db.config.bankHolder);
  }, [db.config]);

  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    const duration = Number(newServiceDuration);
    const price = Number(newServicePrice);
    if (!newServiceName.trim() || duration <= 0 || price < 0) {
      showToast('Completá nombre, duración válida y precio del servicio', 'warning');
      return;
    }
    addService({
      name: newServiceName.trim(),
      durationMinutes: duration,
      price,
      active: true,
      description: newServiceDesc.trim() || undefined,
    });
    setNewServiceName('');
    setNewServiceDuration('45');
    setNewServicePrice('14000');
    setNewServiceDesc('');
  };

  const startEditService = (srv: Service) => {
    setEditingServiceId(srv.id);
    setEditSrvName(srv.name);
    setEditSrvDuration(String(srv.durationMinutes));
    setEditSrvPrice(String(srv.price));
  };

  const saveEditService = (id: string) => {
    const duration = Number(editSrvDuration);
    const price = Number(editSrvPrice);
    if (!editSrvName.trim() || duration <= 0 || price < 0) {
      showToast('Valores inválidos en el servicio', 'warning');
      return;
    }
    updateService(id, {
      name: editSrvName.trim(),
      durationMinutes: duration,
      price,
    });
    setEditingServiceId(null);
  };

  const handleAddBarber = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBarberName.trim() || !newBarberSpecialty.trim()) {
      showToast('Completá nombre y especialidad del barbero', 'warning');
      return;
    }
    addBarber({
      name: newBarberName.trim(),
      specialty: newBarberSpecialty.trim(),
      active: true,
    });
    setNewBarberName('');
    setNewBarberSpecialty('');
  };

  const handleSavePaymentConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const pct = Number(cardSurcharge);
    if (Number.isNaN(pct) || pct < 0 || pct > 100) {
      showToast('El recargo por tarjeta debe estar entre 0% y 100%', 'warning');
      return;
    }
    if (!bankAlias.trim() || !bankCbu.trim()) {
      showToast('Alias y CBU no pueden estar vacíos', 'warning');
      return;
    }
    updateConfig({
      cardSurchargePercent: pct,
      bankAlias: bankAlias.trim(),
      bankCbu: bankCbu.trim(),
      bankHolder: bankHolder.trim() || 'Studio Barber AJC',
    });
  };

  const handleExportJson = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studio-barber-ajc-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Respaldo JSON descargado', 'success');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      importBackupJson(String(reader.result));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F4F4F5]">
          Configuración de Servicios, Staff y Pagos
        </h2>
        <p className="text-sm text-zinc-400 mt-0.5">
          Administrá el catálogo público, equipo de trabajo, recargos y respaldos locales.
        </p>
      </div>

      {/* 1. Services CRUD */}
      <section className="rounded-2xl bg-[#18181B] border border-white/[0.08] p-5 sm:p-6 space-y-5">
        <div>
          <h3 className="font-serif text-xl font-semibold text-[#F4F4F5]">
            Catálogo de Servicios
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Editá precios, duraciones o activá/desactivá servicios al instante.
          </p>
        </div>

        <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
          {db.services.map((srv) => {
            const isEditing = editingServiceId === srv.id;
            return (
              <div
                key={srv.id}
                className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                {isEditing ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                    <input
                      type="text"
                      value={editSrvName}
                      onChange={(e) => setEditSrvName(e.target.value)}
                      placeholder="Nombre"
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#121212] border border-[#D4AF37]/50 text-sm text-[#F4F4F5]"
                    />
                    <input
                      type="number"
                      min={10}
                      step={5}
                      value={editSrvDuration}
                      onChange={(e) => setEditSrvDuration(e.target.value)}
                      placeholder="Minutos"
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#121212] border border-[#D4AF37]/50 text-sm font-mono text-[#F4F4F5]"
                    />
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={editSrvPrice}
                      onChange={(e) => setEditSrvPrice(e.target.value)}
                      placeholder="Precio ARS"
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#121212] border border-[#D4AF37]/50 text-sm font-mono text-[#F4F4F5]"
                    />
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`font-medium text-base ${
                          srv.active ? 'text-[#F4F4F5]' : 'text-zinc-500 line-through'
                        }`}
                      >
                        {srv.name}
                      </span>
                      <span className="text-xs text-zinc-400">
                        · {srv.active ? 'Activo' : 'Oculto'}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-400 font-mono tabular-nums">
                      {srv.durationMinutes} min · {formatARS(srv.price)} ARS
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isEditing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => saveEditService(srv.id)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#D4AF37] text-[#121212] text-xs font-semibold cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Guardar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingServiceId(null)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 text-xs text-zinc-300 cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => updateService(srv.id, { active: !srv.active })}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          srv.active
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                            : 'border-white/10 bg-[#121212] text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {srv.active ? 'Activo' : 'Activar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditService(srv)}
                        aria-label={`Editar ${srv.name}`}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-white/10 hover:border-[#D4AF37]/60 text-zinc-300 hover:text-[#D4AF37] transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteService(srv.id)}
                        aria-label={`Eliminar ${srv.name}`}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-white/10 hover:border-rose-500/50 text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Service Form */}
        <form
          onSubmit={handleAddService}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1 items-end"
        >
          <div className="sm:col-span-4">
            <label className="block text-xs text-zinc-400 mb-1">Nuevo Servicio</label>
            <input
              type="text"
              value={newServiceName}
              onChange={(e) => setNewServiceName(e.target.value)}
              placeholder="Ej. Coloración o Claritos"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-zinc-400 mb-1">Duración (min)</label>
            <input
              type="number"
              min={10}
              step={5}
              value={newServiceDuration}
              onChange={(e) => setNewServiceDuration(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm font-mono text-[#F4F4F5]"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs text-zinc-400 mb-1">Precio ARS ($)</label>
            <input
              type="number"
              min={0}
              step={500}
              value={newServicePrice}
              onChange={(e) => setNewServicePrice(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm font-mono text-[#F4F4F5]"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#121212] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar Servicio</span>
            </button>
          </div>
        </form>
      </section>

      {/* 2. Staff & Payment Config */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Barbers Manager */}
        <section className="lg:col-span-6 rounded-2xl bg-[#18181B] border border-white/[0.08] p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#F4F4F5]">
              Staff de Barberos
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Incorporá nuevos barberos o gestioná los integrantes actuales.
            </p>
          </div>

          <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
            {db.barbers.map((barber) => (
              <div
                key={barber.id}
                className="py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div
                    className={`font-medium text-sm truncate ${
                      barber.active ? 'text-[#F4F4F5]' : 'text-zinc-500 line-through'
                    }`}
                  >
                    {barber.name}
                  </div>
                  <div className="text-xs text-zinc-400 truncate">
                    {barber.specialty}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateBarber(barber.id, { active: !barber.active })}
                    className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium cursor-pointer ${
                      barber.active
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-white/10 bg-[#121212] text-zinc-400'
                    }`}
                  >
                    {barber.active ? 'Activo' : 'Inactivo'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBarber(barber.id)}
                    aria-label={`Dar de baja a ${barber.name}`}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-white/10 hover:border-rose-500/50 text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddBarber} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={newBarberName}
                onChange={(e) => setNewBarberName(e.target.value)}
                placeholder="Nombre completo"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5]"
              />
              <input
                type="text"
                value={newBarberSpecialty}
                onChange={(e) => setNewBarberSpecialty(e.target.value)}
                placeholder="Especialidad (ej. Fade y Barba)"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5]"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#121212] font-semibold text-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar Barbero</span>
            </button>
          </form>
        </section>

        {/* Payment Config */}
        <section className="lg:col-span-6 rounded-2xl bg-[#18181B] border border-white/[0.08] p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#F4F4F5]">
              Configuración de Pagos y Recargos
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Estos datos se muestran en tiempo real en el portal público de reservas.
            </p>
          </div>

          <form onSubmit={handleSavePaymentConfig} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Recargo por pago con Tarjeta (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={cardSurcharge}
                onChange={(e) => setCardSurcharge(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm font-mono text-[#F4F4F5]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Alias Bancario (Transferencias ARS)
              </label>
              <input
                type="text"
                value={bankAlias}
                onChange={(e) => setBankAlias(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm font-mono text-[#F4F4F5]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                CBU / CVU Bancario
              </label>
              <input
                type="text"
                value={bankCbu}
                onChange={(e) => setBankCbu(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm font-mono text-[#F4F4F5]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Titular de la Cuenta
              </label>
              <input
                type="text"
                value={bankHolder}
                onChange={(e) => setBankHolder(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#121212] border border-white/10 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F4F5]"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#121212] font-semibold text-sm transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Guardar Configuración de Pagos</span>
            </button>
          </form>
        </section>
      </div>

      {/* 3. Autonomous Data Backup & Seed Restore */}
      <section className="rounded-2xl bg-[#18181B] border border-white/[0.08] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#D4AF37]">
              <DatabaseBackup className="w-4 h-4" />
              <h3 className="font-serif text-xl font-semibold text-[#F4F4F5]">
                Respaldo Local y Datos de Prueba
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-zinc-400">
              Exportá toda tu base de datos a un archivo JSON, importá un respaldo previo o
              restaurá los datos iniciales de demostración.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-white/15 hover:border-[#D4AF37]/60 text-xs sm:text-sm font-medium text-zinc-200 hover:text-[#D4AF37] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Respaldo JSON</span>
            </button>

            <label className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-white/15 hover:border-[#D4AF37]/60 text-xs sm:text-sm font-medium text-zinc-200 hover:text-[#D4AF37] transition-colors cursor-pointer whitespace-nowrap">
              <Upload className="w-4 h-4" />
              <span>Importar Respaldo JSON</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="sr-only"
              />
            </label>

            {confirmRestore ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    restoreSeedData();
                    setConfirmRestore(false);
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Confirmar Restauración
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRestore(false)}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-white/15 text-xs text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRestore(true)}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-xs sm:text-sm font-medium text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restaurar Datos de Prueba</span>
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
