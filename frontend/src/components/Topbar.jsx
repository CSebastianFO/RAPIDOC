import React from 'react';

const ROLES_ETIQUETA = {
  PACIENTE: 'Paciente',
  MEDICO: 'Médico',
  ASISTENTE: 'Asistente',
  ADMINISTRADOR: 'Administrador'
};

export default function Topbar({ usuario, onLogout, ocupado }) {
  return (
    <header className="topbar">
      <div className="topbar-brand" aria-label="RAPIDOC">
        <svg viewBox="0 0 80 70" aria-hidden="true">
          <path
            fill="#1877F2"
            d="M40 67C27 59 3 42 3 23 3 11 11 3 22 3c8 0 14 4 18 10C44 7 50 3 58 3c11 0 19 8 19 20 0 19-24 36-37 44Z"
          />
          <path
            fill="none"
            stroke="#a5e0f5"
            strokeWidth="2.4"
            strokeLinejoin="round"
            d="M6 35h15l6-8 4 11 4-21 5 37 9-35 5 16h20"
          />
        </svg>
        <span>RAPIDOC</span>
      </div>

      <div className="topbar-actions">
        <button type="button" className="topbar-bell" aria-label="Notificaciones" title="Notificaciones">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        </button>

        <div className="topbar-user">
          <div className="topbar-user-info">
            <span className="topbar-user-name">{usuario?.nombre || usuario?.usuario}</span>
            <span className="topbar-user-role">{ROLES_ETIQUETA[usuario?.rol] || usuario?.rol}</span>
          </div>
          <button
            type="button"
            className="topbar-logout"
            onClick={onLogout}
            disabled={ocupado}
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </header>
  );
}
