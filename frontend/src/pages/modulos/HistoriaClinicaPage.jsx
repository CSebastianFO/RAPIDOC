import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client.js';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

export default function HistoriaClinicaPage({ usuario, codigo = 'HISTORIAL' }) {
  const rol = usuario?.rol;
  const esPaciente = rol === 'PACIENTE';
  const esMedico = rol === 'MEDICO';

  const [atenciones, setAtenciones] = useState([]);
  const [citasPendientes, setCitasPendientes] = useState([]);
  const [citaId, setCitaId] = useState('');
  const [diagnostico, setDiagnostico] = useState('');
  const [tratamiento, setTratamiento] = useState('');
  const [receta, setReceta] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [pacienteBuscar, setPacienteBuscar] = useState('');
  const [historialPaciente, setHistorialPaciente] = useState([]);
  const [busquedaRealizada, setBusquedaRealizada] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null);

  const cargarPaciente = useCallback(async () => {
    const res = await apiRequest('/api/historia-clinica/mia');
    if (res.ok && Array.isArray(res.data)) {
      setAtenciones(res.data);
    }
  }, []);

  const cargarAgendaMedico = useCallback(async () => {
    const res = await apiRequest('/api/citas/agenda');
    if (res.ok && Array.isArray(res.data)) {
      const activas = res.data.filter((c) => c.estado === 'PENDIENTE' || c.estado === 'CONFIRMADA');
      setCitasPendientes(activas);
      if (activas.length > 0 && !activas.some((c) => String(c.id) === String(citaId))) {
        setCitaId(String(activas[0].id));
      } else if (activas.length === 0) {
        setCitaId('');
      }
    }
  }, [citaId]);

  useEffect(() => {
    if (esPaciente) {
      cargarPaciente();
    } else if (esMedico) {
      cargarAgendaMedico();
    }
  }, [esPaciente, esMedico, cargarPaciente, cargarAgendaMedico]);

  async function buscarHistorialPaciente(e) {
    if (e) e.preventDefault();
    const target = pacienteBuscar.trim();
    if (!target) return;
    setOcupado(true);
    setAviso(null);
    try {
      const res = await apiRequest(`/api/historia-clinica/paciente/${encodeURIComponent(target)}`);
      if (res.ok && Array.isArray(res.data)) {
        setHistorialPaciente(res.data);
        setBusquedaRealizada(true);
      } else {
        setAviso({ texto: res.data?.message || 'No se pudo consultar el historial del paciente.', error: true });
      }
    } finally {
      setOcupado(false);
    }
  }

  async function manejarRegistrarAtencion(e) {
    e.preventDefault();
    if (!citaId) return;
    setOcupado(true);
    setAviso(null);
    try {
      const res = await apiRequest('/api/historia-clinica', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          citaId: Number(citaId),
          diagnostico,
          tratamiento,
          receta,
          observaciones
        })
      });
      if (!res.ok) {
        setAviso({ texto: res.data?.message || res.data?.mensaje || 'No se pudo registrar la atención.', error: true });
        return;
      }
      setDiagnostico('');
      setTratamiento('');
      setReceta('');
      setObservaciones('');
      setAviso({ texto: 'Atención clínica y receta registradas. La cita pasó a estado ATENDIDA.' });
      await cargarAgendaMedico();
      if (res.data?.pacienteUsuario) {
        setPacienteBuscar(res.data.pacienteUsuario);
        const resHist = await apiRequest(`/api/historia-clinica/paciente/${encodeURIComponent(res.data.pacienteUsuario)}`);
        if (resHist.ok && Array.isArray(resHist.data)) {
          setHistorialPaciente(resHist.data);
          setBusquedaRealizada(true);
        }
      }
    } finally {
      setOcupado(false);
    }
  }

  function renderTarjetasAtencion(lista) {
    return (
      <div className="grid-cards" style={{ gridTemplateColumns: '1fr' }}>
        {lista.map((item) => (
          <article key={item.id} className="quick-card">
            <div className="module-header" style={{ marginBottom: '0.5rem' }}>
              <div>
                <span className="module-badge">{item.especialidad}</span>
                <h3>{item.fechaCita} · {item.horaCita} — {item.medicoNombre}</h3>
              </div>
              <button type="button" className="btn-outline" onClick={() => window.print()}>
                Imprimir receta
              </button>
            </div>
            <p><strong>Diagnóstico:</strong> {item.diagnostico}</p>
            <p><strong>Tratamiento:</strong> {item.tratamiento}</p>
            {item.receta && (
              <div style={{ background: '#F8FAFC', border: '1px solid #D8E2EC', borderRadius: '8px', padding: '0.75rem', marginTop: '0.35rem' }}>
                <strong>Receta médica:</strong>
                <pre style={{ margin: '0.35rem 0 0', fontFamily: 'inherit', whiteSpace: 'pre-wrap' }}>{item.receta}</pre>
              </div>
            )}
            {item.observaciones && <p><strong>Observaciones:</strong> {item.observaciones}</p>}
          </article>
        ))}
      </div>
    );
  }

  return (
    <ModuloPlaceholder codigo={codigo}>
      {aviso && (
        <div
          className={aviso.error ? 'aviso error' : 'aviso'}
          role={aviso.error ? 'alert' : 'status'}
          style={{ marginBottom: '1rem' }}
        >
          {aviso.texto}
        </div>
      )}

      {esPaciente ? (
        <section className="card">
          <div className="module-header">
            <div>
              <h1>Mi historial clínico y recetas</h1>
              <p className="module-subtitle">Registro cronológico de tus atenciones médicas e indicaciones.</p>
            </div>
            <button type="button" className="btn-outline" onClick={cargarPaciente} disabled={ocupado}>
              Actualizar
            </button>
          </div>
          {atenciones.length === 0 ? (
            <p className="module-subtitle">Aún no tienes atenciones clínicas registradas.</p>
          ) : (
            renderTarjetasAtencion(atenciones)
          )}
        </section>
      ) : (
        <>
          {esMedico && (
            <section className="card" style={{ marginBottom: '1.25rem' }}>
              <div className="module-header">
                <div>
                  <h1>Registrar atención clínica</h1>
                  <p className="module-subtitle">Selecciona una cita pendiente o confirmada para emitir diagnóstico y receta.</p>
                </div>
              </div>

              {citasPendientes.length === 0 ? (
                <p className="module-subtitle">No tienes citas pendientes o confirmadas por atender en este momento.</p>
              ) : (
                <form onSubmit={manejarRegistrarAtencion}>
                  <div className="form-grid">
                    <div className="field-group" style={{ gridColumn: '1 / -1' }}>
                      <label htmlFor="hc-cita">Cita a atender</label>
                      <select id="hc-cita" value={citaId} onChange={(e) => setCitaId(e.target.value)} required>
                        {citasPendientes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.fecha} {c.hora} — {c.pacienteNombre} ({c.pacienteUsuario}) · {c.motivo}
                            {c.urgencia ? ' [URGENTE]' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field-group">
                      <label htmlFor="hc-diag">Diagnóstico</label>
                      <input
                        id="hc-diag"
                        maxLength={500}
                        required
                        placeholder="Ej. Faringitis aguda"
                        value={diagnostico}
                        onChange={(e) => setDiagnostico(e.target.value)}
                      />
                    </div>
                    <div className="field-group">
                      <label htmlFor="hc-trat">Tratamiento</label>
                      <input
                        id="hc-trat"
                        maxLength={500}
                        required
                        placeholder="Ej. Reposo e hidratación por 5 días"
                        value={tratamiento}
                        onChange={(e) => setTratamiento(e.target.value)}
                      />
                    </div>
                    <div className="field-group" style={{ gridColumn: '1 / -1' }}>
                      <label htmlFor="hc-receta">Receta médica</label>
                      <textarea
                        id="hc-receta"
                        rows="3"
                        maxLength={1000}
                        placeholder="Medicamento, dosis y frecuencia..."
                        value={receta}
                        onChange={(e) => setReceta(e.target.value)}
                      />
                    </div>
                    <div className="field-group" style={{ gridColumn: '1 / -1' }}>
                      <label htmlFor="hc-obs">Observaciones</label>
                      <input
                        id="hc-obs"
                        maxLength={500}
                        placeholder="Notas clínicas adicionales..."
                        value={observaciones}
                        onChange={(e) => setObservaciones(e.target.value)}
                      />
                    </div>
                  </div>
                  <div style={{ marginTop: '1rem' }}>
                    <button type="submit" className="btn-inline" disabled={ocupado}>
                      {ocupado ? 'Guardando...' : 'Guardar atención y marcar atendida'}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          <section className="card">
            <div className="module-header">
              <div>
                <h1>Consultar antecedentes del paciente</h1>
                <p className="module-subtitle">Busca por nombre de usuario del paciente para revisar su historial previo.</p>
              </div>
            </div>

            <form className="filter-bar" onSubmit={buscarHistorialPaciente}>
              <div className="field-group">
                <label htmlFor="hc-buscar-pac">Usuario del paciente</label>
                <input
                  id="hc-buscar-pac"
                  placeholder="Ej. paciente.demo"
                  value={pacienteBuscar}
                  onChange={(e) => setPacienteBuscar(e.target.value)}
                />
              </div>
              <div>
                <button type="submit" className="btn-inline" disabled={ocupado || !pacienteBuscar.trim()}>
                  Buscar historial
                </button>
              </div>
            </form>

            {busquedaRealizada && historialPaciente.length === 0 ? (
              <p className="module-subtitle">El paciente no registra atenciones clínicas previas.</p>
            ) : (
              renderTarjetasAtencion(historialPaciente)
            )}
          </section>
        </>
      )}
    </ModuloPlaceholder>
  );
}
