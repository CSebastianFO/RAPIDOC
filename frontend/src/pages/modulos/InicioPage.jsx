import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../api/client.js';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

export default function InicioPage({ usuario, modulos = [], onSelectModulo }) {
  const [resumen, setResumen] = useState(null);
  const accesosRapidos = modulos.filter((m) => m.codigo !== 'INICIO');

  useEffect(() => {
    apiRequest('/api/inicio/resumen').then((res) => {
      if (res.ok && res.data) {
        setResumen(res.data);
      }
    });
  }, []);

  function renderMetricas() {
    if (!resumen) return null;
    switch (resumen.rol) {
      case 'PACIENTE':
        return (
          <div className="grid-cards" style={{ marginBottom: '1.25rem' }}>
            <article className="quick-card">
              <span className="module-badge">PRÓXIMA CITA</span>
              {resumen.proximaCita ? (
                <>
                  <h3>{resumen.proximaCita.fecha} · {resumen.proximaCita.hora}</h3>
                  <p>{resumen.proximaCita.medicoNombre} ({resumen.proximaCita.especialidad})</p>
                </>
              ) : (
                <>
                  <h3>Sin citas próximas</h3>
                  <p>Reserva una nueva consulta desde Buscar médicos.</p>
                </>
              )}
            </article>
            <article className="quick-card">
              <span className="module-badge">PAGOS</span>
              <h3>Pendientes de pago</h3>
              <p style={{ fontSize: '1.6rem', fontWeight: 700, color: '#153B63' }}>{resumen.pendientesPago ?? 0}</p>
            </article>
            <article className="quick-card">
              <span className="module-badge">HISTORIA CLÍNICA</span>
              <h3>Atenciones registradas</h3>
              <p style={{ fontSize: '1.6rem', fontWeight: 700, color: '#19553E' }}>{resumen.totalAtenciones ?? 0}</p>
            </article>
          </div>
        );
      case 'MEDICO':
        return (
          <div className="grid-cards" style={{ marginBottom: '1.25rem' }}>
            <article className="quick-card">
              <span className="module-badge">HOY</span>
              <h3>Citas de hoy</h3>
              <p style={{ fontSize: '1.6rem', fontWeight: 700, color: '#153B63' }}>{resumen.citasHoy ?? 0}</p>
            </article>
            <article className="quick-card">
              <span className="module-badge">SC-003</span>
              <h3>Urgencias pendientes</h3>
              <p style={{ fontSize: '1.6rem', fontWeight: 700, color: '#8A4B08' }}>{resumen.urgentesPendientes ?? 0}</p>
            </article>
            <article className="quick-card">
              <span className="module-badge">HISTÓRICO</span>
              <h3>Citas atendidas</h3>
              <p style={{ fontSize: '1.6rem', fontWeight: 700, color: '#19553E' }}>{resumen.citasAtendidas ?? 0}</p>
            </article>
          </div>
        );
      case 'ASISTENTE':
        return (
          <div className="grid-cards" style={{ marginBottom: '1.25rem' }}>
            <article className="quick-card">
              <span className="module-badge">RECEPCIÓN</span>
              <h3>Por confirmar hoy</h3>
              <p style={{ fontSize: '1.6rem', fontWeight: 700, color: '#8A4B08' }}>{resumen.porConfirmarHoy ?? 0}</p>
            </article>
            <article className="quick-card">
              <span className="module-badge">VENTANILLA</span>
              <h3>Pagos pendientes</h3>
              <p style={{ fontSize: '1.6rem', fontWeight: 700, color: '#153B63' }}>{resumen.pagosPendientes ?? 0}</p>
            </article>
          </div>
        );
      case 'ADMINISTRADOR':
        return (
          <div className="grid-cards" style={{ marginBottom: '1.25rem' }}>
            <article className="quick-card">
              <span className="module-badge">USUARIOS</span>
              <h3>Usuarios activos</h3>
              <p style={{ fontSize: '1.6rem', fontWeight: 700, color: '#153B63' }}>{resumen.totalUsuarios ?? 0}</p>
            </article>
            <article className="quick-card">
              <span className="module-badge">STAFF</span>
              <h3>Médicos registrados</h3>
              <p style={{ fontSize: '1.6rem', fontWeight: 700, color: '#153B63' }}>{resumen.totalMedicos ?? 0}</p>
            </article>
            <article className="quick-card">
              <span className="module-badge">MES ACTUAL</span>
              <h3>Citas del mes</h3>
              <p style={{ fontSize: '1.6rem', fontWeight: 700, color: '#1877F2' }}>{resumen.citasMes ?? 0}</p>
            </article>
            <article className="quick-card">
              <span className="module-badge">FINANZAS</span>
              <h3>Recaudación total</h3>
              <p style={{ fontSize: '1.6rem', fontWeight: 700, color: '#19553E' }}>
                S/ {Number(resumen.recaudacionTotal ?? 0).toFixed(2)}
              </p>
            </article>
          </div>
        );
      default:
        return null;
    }
  }

  return (
    <ModuloPlaceholder codigo="INICIO">
      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <span className="module-badge">{usuario?.rol || 'SESIÓN'}</span>
        <h1>Bienvenido, {usuario?.nombre || usuario?.usuario}</h1>
        <p className="module-subtitle">Resumen operativo y accesos rápidos a tus módulos habilitados.</p>
      </section>

      {renderMetricas()}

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
