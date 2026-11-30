import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './api/client.js';
import Layout from './components/Layout.jsx';
import ModuloPlaceholder from './components/ModuloPlaceholder.jsx';
import LoginPage from './pages/LoginPage.jsx';
import InicioPage from './pages/modulos/InicioPage.jsx';
import BuscarMedicosPage from './pages/modulos/BuscarMedicosPage.jsx';
import MisCitasPage from './pages/modulos/MisCitasPage.jsx';
import PagosPage from './pages/modulos/PagosPage.jsx';
import PerfilPage from './pages/modulos/PerfilPage.jsx';
import AgendaPage from './pages/modulos/AgendaPage.jsx';
import PacientesPage from './pages/modulos/PacientesPage.jsx';
import HistoriaClinicaPage from './pages/modulos/HistoriaClinicaPage.jsx';
import InformesPage from './pages/modulos/InformesPage.jsx';
import InterconsultasPage from './pages/modulos/InterconsultasPage.jsx';
import ReprogramacionPage from './pages/modulos/ReprogramacionPage.jsx';
import ReportesPage from './pages/modulos/ReportesPage.jsx';
import MedicosAdminPage from './pages/modulos/MedicosAdminPage.jsx';
import RecepcionPage from './pages/modulos/RecepcionPage.jsx';
import UsuariosAdminPage from './pages/UsuariosAdminPage.jsx';

export default function App() {
  const [sesion, setSesion] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [moduloActivo, setModuloActivo] = useState('INICIO');
  const [avisoLogin, setAvisoLogin] = useState(null);

  const cargarSesion = useCallback(async (mantenerModulo = false) => {
    const res = await apiRequest('/api/sesion');
    if (res.status === 401) {
      setSesion(null);
      return;
    }
    if (res.ok && res.data) {
      setSesion(res.data);
      const lista = res.data.modulos || [];
      if (!mantenerModulo) {
        const tieneInicio = lista.some((m) => m.codigo === 'INICIO');
        setModuloActivo(tieneInicio ? 'INICIO' : (lista[0]?.codigo || 'INICIO'));
      }
      setAvisoLogin(null);
    }
  }, []);

  useEffect(() => {
    cargarSesion().finally(() => setCargando(false));
  }, [cargarSesion]);

  async function manejarLogout() {
    setOcupado(true);
    try {
      await apiRequest('/api/salir', { method: 'POST' });
    } finally {
      setSesion(null);
      setAvisoLogin({ texto: 'Sesión cerrada.' });
      setOcupado(false);
    }
  }

  if (cargando) {
    return null;
  }

  if (!sesion) {
    return <LoginPage onLoginSuccess={cargarSesion} initialNotice={avisoLogin} />;
  }

  const modulos = sesion.modulos || [];
  const moduloSeleccionado = modulos.find((m) => m.codigo === moduloActivo);

  function renderizarModulo() {
    switch (moduloActivo) {
      case 'INICIO':
        return <InicioPage usuario={sesion} modulos={modulos} onSelectModulo={setModuloActivo} />;
      case 'BUSCAR_MEDICOS':
        return <BuscarMedicosPage />;
      case 'MIS_CITAS':
        return <MisCitasPage />;
      case 'PAGOS':
        return <PagosPage usuario={sesion} />;
      case 'MIS_DATOS':
      case 'MI_PERFIL':
        return <PerfilPage usuario={sesion} codigo={moduloActivo} />;
      case 'AGENDA':
        return <AgendaPage />;
      case 'PACIENTES':
        return <PacientesPage />;
      case 'HISTORIAL':
      case 'HISTORIA_CLINICA':
        return <HistoriaClinicaPage usuario={sesion} codigo={moduloActivo} />;
      case 'INFORMES':
        return <InformesPage />;
      case 'INTERCONSULTAS':
        return <InterconsultasPage />;
      case 'REPROGRAMACION':
        return <ReprogramacionPage />;
      case 'REPORTES':
        return <ReportesPage />;
      case 'MEDICOS':
      case 'ESPECIALIDADES':
        return <MedicosAdminPage codigo={moduloActivo} />;
      case 'RECEPCION':
        return <RecepcionPage />;
      case 'USUARIOS':
        return <UsuariosAdminPage onRefreshSession={() => cargarSesion(true)} />;
      default:
        return (
          <ModuloPlaceholder codigo={moduloActivo}>
            <section className="card">
              <span className="module-badge">{moduloSeleccionado?.codigo || moduloActivo}</span>
              <h1>{moduloSeleccionado?.nombre || moduloActivo}</h1>
              <p className="module-subtitle">Módulo habilitado para tu sesión actual.</p>
            </section>
          </ModuloPlaceholder>
        );
    }
  }

  return (
    <Layout
      usuario={sesion}
      modulos={modulos}
      moduloActivo={moduloActivo}
      onSelectModulo={setModuloActivo}
      onLogout={manejarLogout}
      ocupado={ocupado}
    >
      {renderizarModulo()}
    </Layout>
  );
}
