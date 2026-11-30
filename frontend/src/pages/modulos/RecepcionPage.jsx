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

export default function RecepcionPage() {
  const [fecha, setFecha] = useState(fechaHoy);
  const [filtroPaciente, setFiltroPaciente] = useState('');
  const [citas, setCitas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null);

  const cargarCitas = useCallback(async (f) => {
    setCargando(true);
    const res = await apiRequest(`/api/recepcion/citas?fecha=${encodeURIComponent(f)}`);
    if (res.ok && Array.isArray(res.data)) {
      setCitas(res.data);
    } else if (!res.ok) {
      setAviso({ texto: res.data?.message || 'No se pudo cargar recepción.', error: true });
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    cargarCitas(fecha);
  }, [cargarCitas, fecha]);

  async function confirmarLlegada(id, registrarPago) {
    setOcupado(true);
    setAviso(null);
    try {
      const res = await apiRequest(`/api/recepcion/citas/${id}/confirmar`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registrarPago,
          metodoPago: 'TARJETA',
          referencia: 'VENTANILLA'
        })
      });
      if (!res.ok) {
        setAviso({ texto: res.data?.message || 'No se pudo procesar en recepción.', error: true });
        return;
      }
      await cargarCitas(fecha);
      setAviso({
        texto: registrarPago
          ? `Cita #${id} confirmada y cobro en ventanilla registrado.`
          : `Llegada confirmada para la cita #${id}.`
      });
    } finally {
      setOcupado(false);
    }
  }

  const q = filtroPaciente.trim().toLowerCase();
  const filtradas = q
    ? citas.filter((c) => c.pacienteNombre.toLowerCase().includes(q) || c.pacienteUsuario.toLowerCase().includes(q))
    : citas;

  return (
    <ModuloPlaceholder codigo="RECEPCION">
      <section className="card">
        <div className="module-header">
          <div>
            <h1>Recepción y atención en ventanilla</h1>
            <p className="module-subtitle">Confirma la llegada de pacientes y registra cobros presenciales.</p>
          </div>
          <button type="button" className="btn-outline" onClick={() => cargarCitas(fecha)} disabled={cargando || ocupado}>
            Actualizar
          </button>
        </div>

        <div className="filter-bar">
          <div className="field-group">
            <label htmlFor="rec-fecha">Fecha</label>
            <input id="rec-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <div className="field-group">
            <label htmlFor="rec-buscar">Buscar paciente</label>
            <input
              id="rec-buscar"
              placeholder="Nombre o usuario..."
              value={filtroPaciente}
              onChange={(e) => setFiltroPaciente(e.target.value)}
            />
          </div>
        </div>

        {aviso && (
          <div
            className={aviso.error ? 'aviso error' : 'aviso'}
            role={aviso.error ? 'alert' : 'status'}
            style={{ marginBottom: '1rem' }}
          >
            {aviso.texto}
          </div>
        )}

        {filtradas.length === 0 && !cargando ? (
          <p className="module-subtitle">No hay citas registradas para esta fecha.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Hora</th>
                  <th>Paciente</th>
                  <th>Médico / Cons.</th>
                  <th>Estado</th>
                  <th>Pago</th>
                  <th>Acciones en ventanilla</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.map((c) => {
                  const confirmable = c.estado === 'PENDIENTE' || c.estado === 'CONFIRMADA';
                  const pagado = c.estadoPago === 'PAGADO';
                  return (
                    <tr key={c.id}>
                      <td><strong>{c.hora}</strong></td>
                      <td>
                        {c.pacienteNombre}
                        <div style={{ fontSize: '0.78rem', color: '#5B6B7D' }}>{c.pacienteUsuario}</div>
                      </td>
                      <td>
                        {c.medicoNombre}
                        <div style={{ fontSize: '0.78rem', color: '#5B6B7D' }}>{c.especialidad} · {c.consultorio}</div>
                      </td>
                      <td><span className={`badge-status${c.estado === 'CONFIRMADA' ? ' ok' : ''}`}>{c.estado}</span></td>
                      <td>
                        S/ {Number(c.monto).toFixed(2)}
                        <div><span className={`badge-status${pagado ? ' ok' : ' warn'}`}>{c.estadoPago}</span></div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                          {c.estado === 'PENDIENTE' && (
                            <button
                              type="button"
                              className="btn-outline"
                              disabled={ocupado}
                              onClick={() => confirmarLlegada(c.id, false)}
                            >
                              Confirmar llegada
                            </button>
                          )}
                          {confirmable && !pagado && (
                            <button
                              type="button"
                              className="btn-inline"
                              disabled={ocupado}
                              onClick={() => confirmarLlegada(c.id, true)}
                            >
                              Registrar pago en ventanilla
                            </button>
                          )}
                        </div>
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
