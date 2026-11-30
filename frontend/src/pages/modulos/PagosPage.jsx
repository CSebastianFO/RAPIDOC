import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client.js';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

const METODOS = [
  { valor: 'TARJETA', etiqueta: 'Tarjeta' },
  { valor: 'YAPE_PLIN', etiqueta: 'Yape / Plin' },
  { valor: 'TRANSFERENCIA', etiqueta: 'Transferencia' }
];

export default function PagosPage({ usuario }) {
  const esPaciente = usuario?.rol === 'PACIENTE';
  const [pendientes, setPendientes] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [metodosPorCita, setMetodosPorCita] = useState({});
  const [referenciasPorCita, setReferenciasPorCita] = useState({});
  const [pagandoId, setPagandoId] = useState(null);
  const [comprobante, setComprobante] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [cargando, setCargando] = useState(true);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    try {
      const tareas = [apiRequest('/api/pagos/historial')];
      if (esPaciente) {
        tareas.unshift(apiRequest('/api/pagos/pendientes'));
      }
      const resultados = await Promise.all(tareas);
      if (esPaciente) {
        const [resPend, resHist] = resultados;
        if (resPend.ok && Array.isArray(resPend.data)) {
          setPendientes(resPend.data);
        }
        if (resHist.ok && Array.isArray(resHist.data)) {
          setHistorial(resHist.data);
        }
      } else {
        const [resHist] = resultados;
        if (resHist.ok && Array.isArray(resHist.data)) {
          setHistorial(resHist.data);
        }
      }
    } finally {
      setCargando(false);
    }
  }, [esPaciente]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  async function manejarPagar(e, cita) {
    e.preventDefault();
    if (pagandoId !== null) return;

    const metodoPago = metodosPorCita[cita.citaId] || 'TARJETA';
    const referencia = (referenciasPorCita[cita.citaId] || '').trim();

    setPagandoId(cita.citaId);
    setAviso(null);
    try {
      const res = await apiRequest('/api/pagos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          citaId: cita.citaId,
          metodoPago,
          referencia
        })
      });
      if (!res.ok) {
        const msg = res.data?.message || res.data?.mensaje || 'No se pudo procesar el pago.';
        setAviso({ texto: msg, error: true });
        await cargarDatos();
        return;
      }
      await cargarDatos();
      setAviso({
        texto: `Pago procesado correctamente. Código de operación: ${res.data.codigoOperacion}`
      });
      const resComp = await apiRequest(`/api/pagos/${res.data.id}/comprobante`);
      if (resComp.ok && resComp.data) {
        setComprobante(resComp.data);
      }
    } finally {
      setPagandoId(null);
    }
  }

  async function verComprobante(pagoId) {
    setAviso(null);
    const res = await apiRequest(`/api/pagos/${pagoId}/comprobante`);
    if (res.ok && res.data) {
      setComprobante(res.data);
    } else {
      setAviso({ texto: res.data?.message || 'No se pudo cargar el comprobante.', error: true });
    }
  }

  return (
    <ModuloPlaceholder codigo="PAGOS">
      {aviso && (
        <div
          className={aviso.error ? 'aviso error' : 'aviso'}
          role={aviso.error ? 'alert' : 'status'}
          style={{ marginBottom: '1rem' }}
        >
          {aviso.texto}
        </div>
      )}

      {esPaciente && (
        <section className="card" style={{ marginBottom: '1.25rem' }}>
          <div className="module-header">
            <div>
              <h1>Citas pendientes de pago</h1>
              <p className="module-subtitle">Selecciona el método de pago y confirma tu operación en línea.</p>
            </div>
            <button type="button" className="btn-outline" onClick={cargarDatos} disabled={cargando || pagandoId !== null}>
              Actualizar
            </button>
          </div>

          {pendientes.length === 0 && !cargando ? (
            <p className="module-subtitle">No tienes citas pendientes de pago.</p>
          ) : (
            <div className="grid-cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))' }}>
              {pendientes.map((cita) => {
                const enviando = pagandoId === cita.citaId;
                const metodo = metodosPorCita[cita.citaId] || 'TARJETA';
                const referencia = referenciasPorCita[cita.citaId] || '';
                return (
                  <article key={cita.citaId} className="quick-card">
                    <div>
                      <span className="module-badge">{cita.especialidad}</span>
                      <h3>{cita.medicoNombre}</h3>
                      <p>{cita.fecha} · {cita.hora} · Consultorio {cita.consultorio}</p>
                      <p style={{ marginTop: '0.25rem' }}>Motivo: {cita.motivo}</p>
                      <p style={{ marginTop: '0.45rem', fontSize: '1.1rem', fontWeight: 700, color: '#153B63' }}>
                        Total: S/ {Number(cita.monto).toFixed(2)}
                      </p>
                    </div>

                    <form onSubmit={(e) => manejarPagar(e, cita)} style={{ borderTop: '1px solid #E8EEF5', paddingTop: '0.75rem' }}>
                      <div className="field-group" style={{ marginBottom: '0.6rem' }}>
                        <label htmlFor={`metodo-${cita.citaId}`}>Método de pago</label>
                        <select
                          id={`metodo-${cita.citaId}`}
                          value={metodo}
                          disabled={pagandoId !== null}
                          onChange={(e) => setMetodosPorCita((prev) => ({ ...prev, [cita.citaId]: e.target.value }))}
                        >
                          {METODOS.map((m) => (
                            <option key={m.valor} value={m.valor}>{m.etiqueta}</option>
                          ))}
                        </select>
                      </div>

                      <div className="field-group" style={{ marginBottom: '0.75rem' }}>
                        <label htmlFor={`ref-${cita.citaId}`}>Referencia / últimos 4 dígitos (opcional)</label>
                        <input
                          id={`ref-${cita.citaId}`}
                          maxLength={40}
                          disabled={pagandoId !== null}
                          placeholder={metodo === 'TARJETA' ? 'Ej. 4242' : 'Ej. Nro. operación'}
                          value={referencia}
                          onChange={(e) => setReferenciasPorCita((prev) => ({ ...prev, [cita.citaId]: e.target.value }))}
                        />
                      </div>

                      <button type="submit" className="btn-inline" disabled={pagandoId !== null}>
                        {enviando ? 'Procesando pago...' : `Pagar S/ ${Number(cita.monto).toFixed(2)}`}
                      </button>
                    </form>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="module-header">
          <div>
            <h1>Historial de pagos y comprobantes</h1>
            <p className="module-subtitle">Registro electrónico de operaciones completadas.</p>
          </div>
        </div>

        {historial.length === 0 && !cargando ? (
          <p className="module-subtitle">Aún no se registran pagos.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Operación</th>
                  <th>Paciente</th>
                  <th>Médico / Fecha</th>
                  <th>Método</th>
                  <th>Monto</th>
                  <th>Estado</th>
                  <th>Comprobante</th>
                </tr>
              </thead>
              <tbody>
                {historial.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.codigoOperacion}</strong></td>
                    <td>{p.pacienteNombre}</td>
                    <td>
                      {p.medicoNombre}
                      <div style={{ fontSize: '0.78rem', color: '#5B6B7D' }}>{p.fechaCita} · {p.horaCita}</div>
                    </td>
                    <td>{p.metodoPago}</td>
                    <td>S/ {Number(p.monto).toFixed(2)}</td>
                    <td><span className="badge-status ok">{p.estado}</span></td>
                    <td>
                      <button
                        type="button"
                        className="btn-outline"
                        onClick={() => verComprobante(p.id)}
                      >
                        Ver comprobante
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {comprobante && (
        <section className="card" role="dialog" aria-label="Comprobante electrónico" style={{ border: '2px solid var(--color-primary)' }}>
          <div className="module-header">
            <div>
              <span className="module-badge">COMPROBANTE ELECTRÓNICO</span>
              <h2>Operación {comprobante.codigoOperacion}</h2>
            </div>
            <button type="button" className="btn-outline" onClick={() => setComprobante(null)}>
              Cerrar
            </button>
          </div>
          <div className="form-grid">
            <div><strong>Paciente:</strong> {comprobante.pacienteNombre} ({comprobante.pacienteUsuario})</div>
            <div><strong>Médico:</strong> {comprobante.medicoNombre} — {comprobante.especialidad}</div>
            <div><strong>Cita:</strong> {comprobante.fechaCita} · {comprobante.horaCita} (Cons. {comprobante.consultorio})</div>
            <div><strong>Método de pago:</strong> {comprobante.metodoPago}</div>
            <div><strong>Monto pagado:</strong> S/ {Number(comprobante.monto).toFixed(2)}</div>
            <div><strong>Estado:</strong> {comprobante.estado}</div>
          </div>
        </section>
      )}
    </ModuloPlaceholder>
  );
}
