import React from 'react';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

const DESCRIPCIONES_ROL = {
  PACIENTE: 'Gestiona tus citas médicas, pagos y datos personales desde un solo lugar.',
  MEDICO: 'Revisa tu agenda del día, atiende pacientes y registra informes clínicos.',
  ASISTENTE: 'Coordina agendas médicas, confirma asistencias y gestiona reprogramaciones.',
  ADMINISTRADOR: 'Supervisa usuarios, permisos del sistema y operaciones generales.'
};

export default function InicioPage({ usuario, modulos = [], onSelectModulo }) {
  const accesosRapidos = modulos.filter((m) => m.codigo !== 'INICIO');

  return (
    <ModuloPlaceholder codigo="INICIO">
      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <span className="module-badge">{usuario?.rol || 'SESIÓN'}</span>
        <h1>Bienvenido, {usuario?.nombre || usuario?.usuario}</h1>
        <p className="module-subtitle">
          {DESCRIPCIONES_ROL[usuario?.rol] || 'Panel principal de RAPIDOC.'}
        </p>
      </section>

      <div className="grid-cards">
        {accesosRapidos.map((mod) => (
          <article key={mod.codigo} className="quick-card">
            <div>
              <span className="module-badge">{mod.codigo}</span>
              <h3>{mod.nombre}</h3>
              <p>Acceso directo al módulo {mod.nombre.toLowerCase()}.</p>
            </div>
            <button
              type="button"
              className="btn-inline"
              onClick={() => onSelectModulo?.(mod.codigo)}
            >
              Abrir módulo
            </button>
          </article>
        ))}
      </div>
    </ModuloPlaceholder>
  );
}
