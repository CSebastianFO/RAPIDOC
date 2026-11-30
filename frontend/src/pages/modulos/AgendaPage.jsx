import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client.js';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

export default function AgendaPage() {
  const [citas, setCitas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null);

  const cargarAgenda = useCallback(async () => {
    setCargando(true);
    const res = await apiRequest('/api/citas/agenda');
    if (res.ok && Array.isArray(res.data)) {
      setCitas(res.data);
    } else if (!res.ok) {
      setAviso({ texto: 'No se pudo cargar la agenda médica.', error: true });
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    cargarAgenda();
  }, [cargarAgenda]);

  async function cambiarEstado(id, estado) {
    setOcupado(true);
    setAviso(null);
    try {
      const res = await apiRequest(`/api/citas/${id}/estado`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado })
      });
      if (!res.ok) {
        setAviso({ texto: res.data?.message || 'No se pudo actualizar el estado.', error: true });
        return;
      }
      await cargarAgenda();
      setAviso({ texto: `Cita #${id} actualizada a ${estado}.` });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <ModuloPlaceholder codigo="AGENDA">
      <section className="card">
        <div className="module-header">
          <div>
            <h1>Agenda médica</h1>
            <p className="module-subtitle">Citas asignadas ordenadas por fecha y prioridad de urgencia.</p>
          </div>
          <button type="button" className="btn-outline" onClick={cargarAgenda} disabled={cargando || ocupado}>
            Actualizar
          </button>
        </div>

        {aviso && (
          <p className={aviso.error ? 'aviso error' : 'aviso'} role={aviso.error ? 'alert' : 'status'}>
            {aviso.texto}
          </p>
        )}

        {citas.length === 0 && !cargando ? (
          <p className="module-subtitle">No tienes citas programadas en tu agenda.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Hora</th>
                  <th>Paciente</th>
                  <th>Motivo</th>
                  <th>Urgencia</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {citas.map((c) => (
                  <tr key={c.id}>
                    <td>{c.fecha}</td>
                    <td>{c.hora}</td>
                    <td>{c.pacienteNombre}</td>
                    <td>{c.motivo}</td>
                    <td>
                      <span className={`badge-status${c.urgencia === 'URGENTE' ? ' warn' : ''}`}>
                        {c.urgencia}
                      </span>
                    </td>
                    <td>
                      <span className={`badge-status${c.estado === 'CONFIRMADA' || c.estado === 'ATENDIDA' ? ' ok' : ''}`}>
                        {c.estado}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn-outline"
                          disabled={ocupado || c.estado === 'CONFIRMADA'}
                          onClick={() => cambiarEstado(c.id, 'CONFIRMADA')}
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          className="btn-inline"
                          disabled={ocupado || c.estado === 'ATENDIDA'}
                          onClick={() => cambiarEstado(c.id, 'ATENDIDA')}
                        >
                          Atender
                        </button>
                        <button
                          type="button"
                          className="btn-outline"
                          disabled={ocupado || c.estado === 'CANCELADA'}
                          onClick={() => cambiarEstado(c.id, 'CANCELADA')}
                        >
                          Cancelar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </ModuloPlaceholder>
  );
}
