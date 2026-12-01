import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client.js';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

function fechaHoy() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function BuscarMedicosPage({ onReservaExitosa }) {
  const [especialidades, setEspecialidades] = useState([]);
  const [especialidadId, setEspecialidadId] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [fecha, setFecha] = useState(fechaHoy);
  const [medicos, setMedicos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null);

  // Estado de reserva por tarjeta
  const [seleccion, setSeleccion] = useState({ medicoId: null, hora: '' });
  const [motivo, setMotivo] = useState('');
  const [urgencia, setUrgencia] = useState(false);

  const cargarMedicos = useCallback(async (espId, q, f) => {
    setCargando(true);
    const params = new URLSearchParams();
    if (espId) params.set('especialidadId', espId);
    if (q && q.trim()) params.set('q', q.trim());
    if (f) params.set('fecha', f);
    const res = await apiRequest(`/api/medicos?${params.toString()}`);
    if (res.ok && Array.isArray(res.data)) {
      setMedicos(res.data);
    } else {
      setAviso({ texto: 'No se pudo cargar la lista de médicos.', error: true });
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    apiRequest('/api/especialidades').then((res) => {
      if (res.ok && Array.isArray(res.data)) {
        setEspecialidades(res.data);
      }
    });
  }, []);

  useEffect(() => {
    cargarMedicos(especialidadId, busqueda, fecha);
  }, [cargarMedicos, especialidadId, fecha]);

  function manejarBuscar(e) {
    e.preventDefault();
    setAviso(null);
    setSeleccion({ medicoId: null, hora: '' });
    cargarMedicos(especialidadId, busqueda, fecha);
  }

  async function manejarReservar(e, medicoId) {
    e.preventDefault();
    if (!seleccion.hora || seleccion.medicoId !== medicoId) {
      setAviso({ texto: 'Selecciona un horario disponible.', error: true });
      return;
    }
    setOcupado(true);
    setAviso(null);
    try {
      const res = await apiRequest('/api/citas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medicoId,
          fecha,
          hora: seleccion.hora,
          motivo,
          urgencia
        })
      });
      if (!res.ok) {
        const detalle = res.data?.message || res.data?.mensaje || 'No se pudo completar la reserva.';
        if (res.status === 409) {
          await cargarMedicos(especialidadId, busqueda, fecha);
          setSeleccion({ medicoId, hora: '' });
          setAviso({
            texto: `Conflicto de horario: ${detalle} Se actualizaron los horarios disponibles; por favor elige otro horario libre.`,
            error: true,
            conflicto: true
          });
        } else {
          setAviso({ texto: detalle, error: true });
        }
        return;
      }
      setMotivo('');
      setUrgencia(false);
      setSeleccion({ medicoId: null, hora: '' });
      await cargarMedicos(especialidadId, busqueda, fecha);
      setAviso({ texto: `Cita reservada para el ${fecha} a las ${res.data.hora}.` });
      if (onReservaExitosa) {
        onReservaExitosa();
      }
    } finally {
      setOcupado(false);
    }
  }

  return (
    <ModuloPlaceholder codigo="BUSCAR_MEDICOS">
      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="module-header">
          <div>
            <h1>Buscar médicos</h1>
            <p className="module-subtitle">Filtra por especialidad, nombre o CMP y elige un horario disponible.</p>
          </div>
        </div>

        <form className="filter-bar" onSubmit={manejarBuscar}>
          <div className="field-group">
            <label htmlFor="bm-esp">Especialidad</label>
            <select
              id="bm-esp"
              value={especialidadId}
              onChange={(e) => {
                setEspecialidadId(e.target.value);
                setSeleccion({ medicoId: null, hora: '' });
              }}
            >
              <option value="">Todas las especialidades</option>
              {especialidades.map((esp) => (
                <option key={esp.id} value={esp.id}>{esp.nombre}</option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label htmlFor="bm-q">Nombre o CMP</label>
            <input
              id="bm-q"
              placeholder="Ej. Médico o 054321..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <div className="field-group">
            <label htmlFor="bm-fecha">Fecha de atención</label>
            <input
              id="bm-fecha"
              type="date"
              min={fechaHoy()}
              value={fecha}
              onChange={(e) => {
                setFecha(e.target.value);
                setSeleccion({ medicoId: null, hora: '' });
              }}
            />
          </div>
          <div>
            <button type="submit" className="btn-inline" disabled={cargando}>
              {cargando ? 'Buscando...' : 'Buscar'}
            </button>
          </div>
        </form>

        {aviso && (
          <div
            className={aviso.error ? 'aviso error' : 'aviso'}
            role={aviso.error ? 'alert' : 'status'}
            style={aviso.conflicto ? { border: '1px solid #DC2626', fontWeight: 600 } : undefined}
          >
            {aviso.texto}
          </div>
        )}
      </section>

      {medicos.length === 0 && !cargando ? (
        <section className="card">
          <p className="module-subtitle">No se encontraron médicos con los filtros seleccionados.</p>
        </section>
      ) : (
        <div className="grid-cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))' }}>
          {medicos.map((med) => {
            const estaSeleccionado = seleccion.medicoId === med.id;
            return (
              <article key={med.id} className="quick-card">
                <div>
                  <span className="module-badge">{med.especialidad}</span>
                  <h3>{med.nombre}</h3>
                  <p>CMP: {med.cmp} · Consultorio {med.consultorio}</p>
                  <p style={{ marginTop: '0.25rem', fontWeight: 700, color: '#153B63' }}>
                    Tarifa: S/ {Number(med.tarifa).toFixed(2)}
                  </p>
                  {Array.isArray(med.turnos) && med.turnos.length > 0 && (
                    <p style={{ marginTop: '0.25rem', fontSize: '0.84rem', color: '#475569' }}>
                      Horario de atención: {med.turnos.map((t) => `${t.horaInicio} - ${t.horaFin}`).join(' / ')}
                    </p>
                  )}

                  <div style={{ marginTop: '0.85rem' }}>
                    <strong style={{ fontSize: '0.84rem' }}>Horarios ({fecha}):</strong>
                    <div className="slot-grid">
                      {(med.horarios || []).map((bloque) => {
                        const activo = estaSeleccionado && seleccion.hora === bloque.hora;
                        return (
                          <button
                            key={bloque.hora}
                            type="button"
                            className="slot-btn"
                            disabled={!bloque.disponible || ocupado}
                            onClick={() => setSeleccion({ medicoId: med.id, hora: bloque.hora })}
                            style={
                              !bloque.disponible
                                ? { background: '#E2E8F0', color: '#64748B', borderColor: '#CBD5E1', cursor: 'not-allowed', textDecoration: 'line-through' }
                                : activo
                                  ? { background: 'var(--color-primary)', color: '#FFFFFF', borderColor: 'var(--color-primary)' }
                                  : undefined
                            }
                          >
                            {bloque.hora}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {estaSeleccionado && (
                  <form onSubmit={(e) => manejarReservar(e, med.id)} style={{ marginTop: '0.9rem', borderTop: '1px solid #E8EEF5', paddingTop: '0.85rem' }}>
                    <div className="field-group" style={{ marginBottom: '0.65rem' }}>
                      <label htmlFor={`motivo-${med.id}`}>Motivo de la consulta</label>
                      <input
                        id={`motivo-${med.id}`}
                        maxLength={250}
                        required
                        placeholder="Describe tus síntomas o motivo..."
                        value={motivo}
                        onChange={(e) => setMotivo(e.target.value)}
                      />
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.86rem', fontWeight: 600, marginBottom: '0.8rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={urgencia}
                        onChange={(e) => setUrgencia(e.target.checked)}
                        style={{ width: '16px', height: '16px' }}
                      />
                      Atención prioritaria / urgencia
                    </label>
                    <button type="submit" className="btn-inline" disabled={ocupado}>
                      {ocupado ? 'Reservando...' : `Confirmar reserva (${seleccion.hora})`}
                    </button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </ModuloPlaceholder>
  );
}
