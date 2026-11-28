import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { CehLogo } from './CehLogo';
import {
  Building2,
  UserCheck,
  Search,
  CalendarCheck,
  FileText,
  BookOpen,
  LayoutDashboard,
  Download,
  Upload,
  Printer,
  ShieldAlert,
  ShieldCheck,
  FileSpreadsheet,
  Compass,
  Users,
  Menu,
  X,
  LogOut,
  Cloud,
  Ellipsis
} from 'lucide-react';

interface HeaderProps {
  onOpenPrintModal: () => void;
  onOpenExcelModal: () => void;
  onOpenMemberWorksheetModal?: () => void;
  currentUser?: { name: string; role: string; email?: string; photoUrl?: string } | null;
  onLogout?: () => void;
}

type TabId = 'dashboard' | 'doctors' | 'hospitals' | 'map' | 'visits' | 'cases' | 'resources' | 'congregations' | 'admin';

interface NavItem {
  id: TabId;
  label: string;
  icon: React.ElementType;
  alertCount?: number; // solo se muestra cuando hay algo que atender
}

interface ActionItem {
  label: string;
  icon: React.ElementType;
  onClick: () => void;
  dividerBefore?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenPrintModal,
  onOpenExcelModal,
  onOpenMemberWorksheetModal,
  currentUser,
  onLogout
}) => {
  const {
    activeTab,
    setActiveTab,
    globalSearch,
    setGlobalSearch,
    exportDataJSON,
    importDataJSON,
    stats,
    isCloudSynced,
    syncAllToCloud,
    isAdmin
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const menusRef = useRef<HTMLDivElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<'more' | 'user' | null>(null);

  // Cierra los menús desplegables al hacer clic fuera o presionar Esc
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menusRef.current && !menusRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      if (content) {
        const success = importDataJSON(content);
        if (success) {
          alert('¡Datos importados con éxito!');
        } else {
          alert('Error al importar el archivo JSON. Verifique que el formato sea correcto.');
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSync = () => {
    syncAllToCloud().then((res) => {
      if (res.ok) alert('¡Todos los datos han sido sincronizados a la Nube con éxito!');
      else alert(`Error al sincronizar con la Nube:\n${res.error || 'Verifica tu conexión.'}`);
    });
  };

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Inicio', icon: LayoutDashboard },
    { id: 'doctors', label: 'Médicos', icon: UserCheck },
    { id: 'hospitals', label: 'Hospitales', icon: Building2 },
    { id: 'map', label: 'Mapa', icon: Compass },
    { id: 'visits', label: 'Visitas', icon: CalendarCheck },
    { id: 'cases', label: 'Casos', icon: ShieldAlert, alertCount: stats.activeCasesCount },
    { id: 'congregations', label: 'Congregaciones', icon: Users },
    { id: 'resources', label: 'Recursos', icon: BookOpen },
    // El Panel Admin solo aparece si la cuenta es admin.
    ...(isAdmin ? [{ id: 'admin' as const, label: 'Admin', icon: ShieldCheck }] : [])
  ];

  const actions: ActionItem[] = [
    ...(onOpenMemberWorksheetModal
      ? [{ label: 'Hoja de trabajo por miembro (PDF)', icon: FileText, onClick: onOpenMemberWorksheetModal }]
      : []),
    { label: 'Reporte imprimible de médicos', icon: Printer, onClick: onOpenPrintModal },
    { label: 'Importar Excel / CSV', icon: FileSpreadsheet, onClick: onOpenExcelModal },
    { label: 'Exportar copia (JSON)', icon: Download, onClick: exportDataJSON, dividerBefore: true },
    { label: 'Importar copia (JSON)', icon: Upload, onClick: () => fileInputRef.current?.click() }
  ];

  const goTo = (id: TabId) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  const Avatar = ({ size = 'w-8 h-8' }: { size?: string }) =>
    currentUser?.photoUrl ? (
      <img src={currentUser.photoUrl} alt={currentUser.name} className={`${size} rounded-full object-cover`} />
    ) : (
      <div className={`${size} rounded-full bg-sky-100 text-sky-700 flex items-center justify-center text-xs font-semibold`}>
        {currentUser?.name.charAt(0)}
      </div>
    );

  const iconBtn =
    'p-2 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors';

  return (
    <header className="bg-white/95 backdrop-blur text-slate-900 border-b border-slate-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Fila principal */}
        <div className="flex items-center h-16 gap-4">
          {/* Logo y nombre */}
          <button onClick={() => goTo('dashboard')} className="flex items-center gap-3 text-left shrink-0">
            <div className="w-9 h-9 rounded-xl bg-sky-50 p-1.5 flex items-center justify-center">
              <CehLogo color="#0284c7" className="w-full h-full" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-tight text-slate-900">CEH Zona 3</div>
              <div className="text-[11px] text-slate-500 hidden sm:block">Comité de Enlace con Hospitales</div>
            </div>
          </button>

          {/* Búsqueda (escritorio) */}
          <div className="flex-1 max-w-md mx-auto hidden md:block">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar médico, hospital o especialidad"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                className="w-full bg-slate-100 text-sm text-slate-900 placeholder-slate-400 pl-10 pr-9 py-2 rounded-full border border-transparent focus:outline-none focus:bg-white focus:border-sky-300 focus:ring-4 focus:ring-sky-100 transition-all"
              />
              {globalSearch && (
                <button
                  onClick={() => setGlobalSearch('')}
                  aria-label="Borrar búsqueda"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 md:hidden" />

          {/* Acciones */}
          <div ref={menusRef} className="flex items-center gap-1">
            {/* Búsqueda (móvil) */}
            <button
              onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
              aria-label="Buscar"
              className={`${iconBtn} md:hidden`}
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Estado de la nube */}
            <button
              onClick={handleSync}
              title={isCloudSynced ? 'Sincronizado en la Nube. Clic para volver a sincronizar' : 'Sincronizar con la Nube'}
              aria-label="Sincronizar con la Nube"
              className={`${iconBtn} relative hidden md:inline-flex`}
            >
              <Cloud className="w-5 h-5" />
              <span
                className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-white ${
                  isCloudSynced ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
              />
            </button>

            {/* Más acciones */}
            <div className="relative hidden md:block">
              <button
                onClick={() => setOpenMenu(openMenu === 'more' ? null : 'more')}
                aria-label="Más opciones"
                className={iconBtn}
              >
                <Ellipsis className="w-5 h-5" />
              </button>
              {openMenu === 'more' && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-lg py-1.5 z-50">
                  {actions.map((a) => {
                    const Icon = a.icon;
                    return (
                      <React.Fragment key={a.label}>
                        {a.dividerBefore && <hr className="border-slate-100 my-1.5" />}
                        <button
                          onClick={() => {
                            a.onClick();
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-3"
                        >
                          <Icon className="w-4 h-4 text-slate-400" />
                          {a.label}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Usuario */}
            {currentUser && (
              <div className="relative hidden sm:block ml-1">
                <button
                  onClick={() => setOpenMenu(openMenu === 'user' ? null : 'user')}
                  aria-label="Cuenta"
                  className="rounded-full hover:ring-4 hover:ring-slate-100 transition-all"
                >
                  <Avatar />
                </button>
                {openMenu === 'user' && (
                  <div className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-2xl shadow-lg py-1.5 z-50">
                    <div className="px-4 py-2.5 flex items-center gap-3">
                      <Avatar size="w-9 h-9" />
                      <div className="min-w-0 leading-tight">
                        <div className="text-sm font-semibold text-slate-900 truncate">{currentUser.name}</div>
                        <div className="text-xs text-slate-500 truncate">{currentUser.role}</div>
                      </div>
                    </div>
                    {onLogout && (
                      <>
                        <hr className="border-slate-100 my-1.5" />
                        <button
                          onClick={onLogout}
                          className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-3"
                        >
                          <LogOut className="w-4 h-4 text-slate-400" />
                          Cerrar sesión
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Hamburguesa (móvil) */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Menú"
              className={`${iconBtn} md:hidden`}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Búsqueda móvil desplegable */}
        {mobileSearchOpen && (
          <div className="md:hidden pb-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                autoFocus
                type="text"
                placeholder="Buscar en el Comité"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                className="w-full bg-slate-100 text-sm text-slate-900 placeholder-slate-400 pl-10 pr-4 py-2 rounded-full border border-transparent focus:outline-none focus:bg-white focus:border-sky-300 focus:ring-4 focus:ring-sky-100"
              />
            </div>
          </div>
        )}

        {/* Navegación (escritorio) */}
        <nav className="hidden md:flex items-center gap-1 overflow-x-auto -mb-px">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2 px-3 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                  isActive
                    ? 'text-sky-700 border-sky-600'
                    : 'text-slate-500 border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
                {!!item.alertCount && (
                  <span className="min-w-[1.25rem] text-center text-[11px] leading-5 px-1.5 rounded-full font-semibold bg-amber-100 text-amber-800">
                    {item.alertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Menú móvil */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white px-3 pt-2 pb-4 max-h-[calc(100vh-4rem)] overflow-y-auto">
          <div className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => goTo(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-3 text-[15px] font-medium rounded-xl ${
                    isActive ? 'bg-sky-50 text-sky-700' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className={`w-5 h-5 ${isActive ? 'text-sky-600' : 'text-slate-400'}`} />
                    {item.label}
                  </span>
                  {!!item.alertCount && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-800">
                      {item.alertCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <hr className="border-slate-100 my-3" />

          <div className="space-y-0.5">
            <button
              onClick={() => {
                handleSync();
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 text-sm text-slate-700 rounded-xl hover:bg-slate-50"
            >
              <span className="flex items-center gap-3">
                <Cloud className="w-5 h-5 text-slate-400" />
                Sincronizar con la Nube
              </span>
              <span className={`w-2 h-2 rounded-full ${isCloudSynced ? 'bg-emerald-500' : 'bg-amber-400'}`} />
            </button>
            {actions.map((a) => {
              const Icon = a.icon;
              return (
                <button
                  key={a.label}
                  onClick={() => {
                    a.onClick();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-sm text-slate-700 rounded-xl hover:bg-slate-50"
                >
                  <Icon className="w-5 h-5 text-slate-400" />
                  {a.label}
                </button>
              );
            })}
          </div>

          {currentUser && (
            <>
              <hr className="border-slate-100 my-3" />
              <div className="flex items-center justify-between px-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar />
                  <div className="min-w-0 leading-tight">
                    <div className="text-sm font-semibold text-slate-900 truncate">{currentUser.name}</div>
                    <div className="text-xs text-slate-500 truncate">{currentUser.role}</div>
                  </div>
                </div>
                {onLogout && (
                  <button
                    onClick={onLogout}
                    className="flex items-center gap-2 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 rounded-xl"
                  >
                    <LogOut className="w-4 h-4" />
                    Salir
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Selector oculto para importar copia JSON */}
      <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".json" className="hidden" />
    </header>
  );
};
