import React from 'react';

function ModuloIcono({ icono }) {
  const trazos = {
    home: (
      <>
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20h14V9.5" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="4" width="18" height="17" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </>
    ),
    'calendar-check': (
      <>
        <rect x="3" y="4" width="18" height="17" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
        <path d="m9 15 2 2 4-4" />
      </>
    ),
    'credit-card': (
      <>
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M2 10h20" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20a8 8 0 0 1 16 0" />
      </>
    ),
    users: (
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2 20a7 7 0 0 1 14 0" />
        <path d="M17 11a3 3 0 1 0 0-6" />
        <path d="M22 20a5.5 5.5 0 0 0-4-5.3" />
      </>
    ),
    'file-text': (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M8 13h8M8 17h6" />
      </>
    ),
    clipboard: (
      <>
        <rect x="8" y="2" width="8" height="4" rx="1" />
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      </>
    ),
    'share-2': (
      <>
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
      </>
    ),
    'refresh-cw': (
      <>
        <path d="M21 4v5h-5" />
        <path d="M3 20v-5h5" />
        <path d="M20.5 9A9 9 0 0 0 5.6 5.6L3 8" />
        <path d="M3.5 15a9 9 0 0 0 14.9 3.4L21 16" />
      </>
    ),
    shield: (
      <>
        <path d="M12 2 4 5v6c0 5.2 3.4 9.9 8 11 4.6-1.1 8-5.8 8-11V5l-8-3Z" />
      </>
    )
  };

  const contenido = trazos[icono] || <circle cx="12" cy="12" r="8" />;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {contenido}
    </svg>
  );
}

export default function Sidebar({ modulos = [], moduloActivo, onSelectModulo }) {
  return (
    <aside className="sidebar" aria-label="Módulos del sistema">
      {modulos.map((modulo) => {
        const activo = modulo.codigo === moduloActivo;
        return (
          <button
            key={modulo.codigo}
            type="button"
            className={`sidebar-item${activo ? ' active' : ''}`}
            onClick={() => onSelectModulo(modulo.codigo)}
            aria-current={activo ? 'page' : undefined}
          >
            <ModuloIcono icono={modulo.icono} />
            <span>{modulo.nombre}</span>
          </button>
        );
      })}
    </aside>
  );
}
