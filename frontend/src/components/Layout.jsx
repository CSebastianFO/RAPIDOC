import React from 'react';
import Topbar from './Topbar.jsx';
import Sidebar from './Sidebar.jsx';

export default function Layout({ usuario, modulos, moduloActivo, onSelectModulo, onLogout, ocupado, children }) {
  return (
    <div className="app-shell">
      <Topbar usuario={usuario} onLogout={onLogout} ocupado={ocupado} />
      <div className="app-body">
        <Sidebar
          modulos={modulos}
          moduloActivo={moduloActivo}
          onSelectModulo={onSelectModulo}
        />
        <main className="workspace">
          {children}
        </main>
      </div>
    </div>
  );
}
