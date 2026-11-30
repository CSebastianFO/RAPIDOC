import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client.js';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

const DIAS_SEMANA = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export default function BuscarMedicosPage({ onReservarConMedico }) {
  const [especialidades, setEspecialidades] = useState([]);
  const [especialidadId, setEspecialidadId] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [medicos, setMedicos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const cargarMedicos = useCallback(async (espId, q) => {
    setCargando(true);
    setError(null);
    const params = new URLSearchParams();
    if (espId) params.set('especialidadId', espId);
    if (q && q.trim()) params.set('q', q.trim());
    const qs = params.toString();
    const res = await apiRequest(`/api/medicos${qs ? `?${qs}` : ''}`);
    if (res.ok && Array.isArray(res.data)) {
      setMedicos(res.data);
    } else {
      setError('No se pudo cargar la lista de médicos.');
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    apiRequest('/api/especialidades').then((res) => {
      if (res.ok && Array.isArray(res.data)) {
        setEspecialidades(res.data);
      }
    });
    cargarMedicos('', '');
  }, [cargarMedicos]);

  function manejarBuscar(e) {
    e.preventDefault();
    cargarMedicos(especialidadId, busqueda);
  }

  return (
    <ModuloPlaceholder codigo="BUSCAR_MEDICOS">
      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="module-header">
          <div>
            <h1>Buscar médicos</h1>
            <p className="module-subtitle">Consulta médicos por especialidad o nombre y revisa sus horarios disponibles.</p>
          </div>
        </div>

        <form className="filter-bar" onSubmit={manejarBuscar}>
          <div className="field-group">
            <label htmlFor="bm-esp">Especialidad</label>
            <select id="bm-esp" value={especialidadId} onChange={(e) => setEspecialidadId(e.target.value)}>
              <option value="">Todas las especialidades</option>
              {especialidades.map((esp) => (
                <option key={esp.id} value={esp.id}>{esp.nombre}</option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label htmlFor="bm-q">Nombre o especialidad</label>
            <input
              id="bm-q"
              placeholder="Ej. Medicina General..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <div>
            <button type="submit" className="btn-inline" disabled={cargando}>
              {cargando ? 'Buscando...' : 'Buscar'}
            </button>
          </div>
        </form>
        {error && <p className="aviso error" role="alert">{error}</p>}
      </section>

      {medicos.length === 0 && !cargando ? (
        <section className="card">
          <p className="module-subtitle">No se encontraron médicos con los filtros seleccionados.</p>
        </section>
      ) : (
        <div className="grid-cards">
          {medicos.map((med) => {
            const dias = Array.from(new Set((med.horarios || []).map((h) => DIAS_SEMANA[h.diaSemana]).filter(Boolean)));
            const horas = Array.from(new Set((med.horarios || []).map((h) => h.hora)));
            return (
              <article key={med.id} className="quick-card">
                <div>
                  <span className="module-badge">{med.especialidad}</span>
                  <h3>{med.nombre}</h3>
                  <p>{med.consultorio}</p>
                  <p style={{ marginTop: '0.4rem' }}>
                    Días: {dias.join(', ') || 'Por definir'}
                  </p>
                  <p style={{ marginTop: '0.2rem' }}>
                    Horarios: {horas.slice(0, 4).join(' · ')}{horas.length > 4 ? ' ...' : ''}
                  </p>
                </div>
                {onReservarConMedico && (
                  <button
                    type="button"
                    className="btn-inline"
                    onClick={() => onReservarConMedico(med)}
                  >
                    Reservar cita
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </ModuloPlaceholder>
  );
}
