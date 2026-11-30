import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client.js';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

function claseEstado(estado) {
  if (estado === 'CONFIRMADA' || estado === 'ATENDIDA') return 'badge-status ok';
  if (estado === 'PENDIENTE') return 'badge-status warn';
  return 'badge-status';
}

export default function MisCitasPage() {
  const [citas, setCitas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null);

  const cargarCitas = useCallback(async () => {
    setCargando(true);
    const res = await apiRequest('/api/citas/mias');
    if (res.ok && Array.isArray(res.data)) {
      setCitas(res.data);
    } else if (!res.ok) {
      setAviso({ texto: 'No se pudo cargar tu historial de citas.', error: true });
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    cargarCitas();
  }, [cargarCitas]);

  async function manejarCancelar(id) {
    setOcupado(true);
    setAviso(null);
    try {
      const res = await apiRequest(`/api/citas/${id}/cancelar`, {
        method: 'PATCH'
      });
      if (!res.ok) {
        setAviso({ texto: res.data?.message || 'No se pudo cancelar la cita.', error: true });
        return;
      }
      await cargarCitas();
      setAviso({ texto: `Cita #${id} cancelada correctamente.` });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <ModuloPlaceholder codigo="MIS_CITAS">
      <section className="card">
        <div className="module-header">
          <div>
            <h1>Mis citas</h1>
            <p className="module-subtitle">Consulta el estado de tus reservas, prioridad, pagos y cancelaciones.</p>
          </div>
          <button type="button" className="btn-outline" onClick={cargarCitas} disabled={cargando || ocupado}>
            Actualizar
          </button>
        </div>

        {aviso && (
          <p className={aviso.error ? 'aviso error' : 'aviso'} role={aviso.error ? 'alert' : 'status'}>
            {aviso.texto}
          </p>
        )}

        {citas.length === 0 && !cargando ? (
          <p className="module-subtitle">Aún no tienes citas registradas. Puedes reservar desde Buscar médicos.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Hora</th>
                  <th>Médico</th>
                  <th>Consultorio</th>
                  <th>Motivo</th>
                  <th>Prioridad</th>
                  <th>Pago</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {citas.map((c) => {
                  const cancelable = c.estado === 'PENDIENTE' || c.estado === 'CONFIRMADA';
                  return (
                    <tr key={c.id}>
                      <td>{c.fecha}</td>
                      <td>{c.hora}</td>
                      <td>
                        <strong>{c.medicoNombre}</strong>
                        <div style={{ fontSize: '0.78rem', color: '#5B6B7D' }}>{c.especialidad}</div>
                      </td>
                      <td>{c.consultorio}</td>
                      <td>{c.motivo}</td>
                      <td>
                        {c.urgencia ? (
                          <span className="badge-status warn">URGENTE</span>
                        ) : (
                          <span className="badge-status">NORMAL</span>
                        )}
                      </td>
                      <td>
                        S/ {Number(c.monto).toFixed(2)}
                        <div style={{ fontSize: '0.76rem', color: '#5B6B7D' }}>{c.estadoPago}</div>
                      </td>
                      <td><span className={claseEstado(c.estado)}>{c.estado}</span></td>
                      <td>
                        {cancelable && (
                          <button
                            type="button"
                            className="btn-outline"
                            disabled={ocupado}
                            onClick={() => manejarCancelar(c.id)}
                          >
                            Cancelar
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </ModuloPlaceholder>
  );
}
