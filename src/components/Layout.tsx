import type { ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  Award,
  Banknote,
  FileCheck2,
  Gauge,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  PhoneCall,
  ShieldAlert,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavGroup {
  label: string;
  items: Array<{
    to: string;
    label: string;
    tag: string;
    icon: ReactNode;
    soloAdmin?: boolean;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Base',
    items: [
      { to: '/', label: 'Estado de Servicios', tag: 'HU-01', icon: <LayoutDashboard size={16} /> },
      {
        to: '/simulador',
        label: 'Simulador de la demo',
        tag: 'HU-02',
        icon: <SlidersHorizontal size={16} />,
        soloAdmin: true,
      },
    ],
  },
  {
    label: 'MVP 1 · 60%',
    items: [
      { to: '/solicitud', label: 'Solicitar Crédito', tag: 'HU-03', icon: <FileCheck2 size={16} /> },
      { to: '/scoring', label: 'Motor de Scoring & Buró', tag: 'HU-04/05', icon: <Gauge size={16} /> },
      { to: '/creditos', label: 'Créditos & Revisión', tag: 'HU-06', icon: <Activity size={16} /> },
    ],
  },
  {
    label: 'MVP 2 · 70%',
    items: [
      { to: '/desembolsos', label: 'Desembolsos', tag: 'HU-07', icon: <Banknote size={16} /> },
      { to: '/cobranza', label: 'Cobranza', tag: 'HU-08', icon: <PhoneCall size={16} /> },
    ],
  },
  {
    label: 'MVP 3 · 80%',
    items: [
      { to: '/inversionistas', label: 'Portal Inversionistas', tag: 'HU-09', icon: <TrendingUp size={16} /> },
      { to: '/fraude', label: 'Alertas de Fraude', tag: 'HU-10', icon: <ShieldAlert size={16} /> },
      { to: '/educacion', label: 'Educación Financiera', tag: 'HU-11', icon: <GraduationCap size={16} /> },
    ],
  },
  {
    label: 'MVP 4 · 100%',
    items: [
      { to: '/auditoria', label: 'Auditoría Superintendencia', tag: 'HU-12', icon: <Award size={16} /> },
    ],
  },
];

export function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-header">
          <div className="brand-mark">NL</div>
          <div>
            <div className="brand-title">NeoLend</div>
            <div className="brand-subtitle">FinTech de Crédito Digital</div>
          </div>
        </div>

        <nav aria-label="Navegación principal">
          {NAV_GROUPS.map((group) => (
            <div className="nav-section" key={group.label}>
              <div className="nav-section-label">{group.label}</div>
              {group.items.filter((item) => !item.soloAdmin || user?.rol === 'ADMIN').map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                >
                  <span className="nav-link-left">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  <span className="nav-tag">{item.tag}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          {user && (
            <div className="user-pill">
              <div className="user-name">{user.nombre}</div>
              <span className="user-role">{user.rol}</span>
            </div>
          )}
          <button type="button" className="btn btn-secondary" onClick={logout}>
            <LogOut size={15} />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            NeoLend Financial Corp. · Hackathon Final
          </div>
          {user && (
            <span className="badge badge-info">
              {user.email}
              {user.fondoId ? ` · ${user.fondoId}` : ''}
            </span>
          )}
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
