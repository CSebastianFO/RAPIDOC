import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client.js';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

export default function MedicosAdminPage({ codigo = 'MEDICOS' }) {
  const [especialidades, setEspecialidades] = useState([]);
  const [medicos, setMedicos] = useState([]);
  const [cuentasDisponibles, setCuentasDisponibles] = useState([]);
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const [nuevaEsp, setNuevaEsp] = useState({ nombre: '', descripcion: '' });
  const [nuevoMed, setNuevoMed] = useState({
    usuario: '',
    especialidadId: '',
    cmp: '',
    consultorio: '',
    tarifa: '80.00'
  });
  const [ediciones, setEdiciones] = useState({});

  const cargarTodo = useCallback(async () => {
    const [resEsp, resMed, resDisp] = await Promise.all([
      apiRequest('/api/admin/especialidades'),
      apiRequest('/api/admin/medicos'),
      apiRequest('/api/admin/medicos/disponibles')
    ]);
    if (resEsp.ok && Array.isArray(resEsp.data)) {
      setEspecialidades(resEsp.data);
      if (resEsp.data.length > 0 && !nuevoMed.especialidadId) {
        setNuevoMed((prev) => ({ ...prev, especialidadId: String(resEsp.data[0].id) }));
      }
    }
    if (resMed.ok && Array.isArray(resMed.data)) {
      setMedicos(resMed.data);
      const mapEd = {};
      for (const m of resMed.data) {
        mapEd[m.id] = {
          especialidadId: String(m.especialidadId),
          consultorio: m.consultorio,
          tarifa: String(m.tarifa)
        };
      }
      setEdiciones(mapEd);
    }
    if (resDisp.ok && Array.isArray(resDisp.data)) {
      setCuentasDisponibles(resDisp.data);
      if (resDisp.data.length > 0 && !nuevoMed.usuario) {
        setNuevoMed((prev) => ({ ...prev, usuario: resDisp.data[0].usuario }));
      }
    }
  }, [nuevoMed.especialidadId, nuevoMed.usuario]);

  useEffect(() => {
    cargarTodo();
  }, [cargarTodo]);

  async function manejarCrearEspecialidad(e) {
    e.preventDefault();
    setOcupado(true);
    setAviso(null);
    try {
      const res = await apiRequest('/api/admin/especialidades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nuevaEsp)
      });
      if (!res.ok) {
        setAviso({ texto: res.data?.message || 'No se pudo registrar la especialidad.', error: true });
        return;
      }
      setNuevaEsp({ nombre: '', descripcion: '' });
      await cargarTodo();
      setAviso({ texto: `Especialidad "${res.data.nombre}" registrada.` });
    } finally {
      setOcupado(false);
    }
  }

  async function manejarCrearMedico(e) {
    e.preventDefault();
    setOcupado(true);
    setAviso(null);
    try {
      const res = await apiRequest('/api/admin/medicos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          usuario: nuevoMed.usuario,
          especialidadId: Number(nuevoMed.especialidadId),
          cmp: nuevoMed.cmp,
          consultorio: nuevoMed.consultorio,
          tarifa: Number(nuevoMed.tarifa)
        })
      });
      if (!res.ok) {
        setAviso({ texto: res.data?.message || 'No se pudo vincular el perfil médico.', error: true });
        return;
      }
      setNuevoMed((prev) => ({ ...prev, usuario: '', cmp: '', consultorio: '', tarifa: '80.00' }));
      await cargarTodo();
      setAviso({ texto: `Perfil médico vinculado para "${res.data.usuario}".` });
    } finally {
      setOcupado(false);
    }
  }

  async function manejarActualizarMedico(id) {
    const ed = ediciones[id];
    if (!ed) return;
    setOcupado(true);
    setAviso(null);
    try {
      const res = await apiRequest(`/api/admin/medicos/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          especialidadId: Number(ed.especialidadId),
          consultorio: ed.consultorio,
          tarifa: Number(ed.tarifa)
        })
      });
      if (!res.ok) {
        setAviso({ texto: res.data?.message || 'No se pudo actualizar el médico.', error: true });
        return;
      }
      await cargarTodo();
      setAviso({ texto: 'Perfil médico actualizado correctamente.' });
    } finally {
      setOcupado(false);
    }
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

      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="module-header">
          <div>
            <h1>Especialidades médicas</h1>
            <p className="module-subtitle">Registra y consulta las especialidades habilitadas para reservas.</p>
          </div>
        </div>

        <form className="filter-bar" onSubmit={manejarCrearEspecialidad}>
          <div className="field-group">
            <label htmlFor="esp-nombre">Nombre de especialidad</label>
            <input
              id="esp-nombre"
              maxLength={80}
              required
              placeholder="Ej. Neurología"
              value={nuevaEsp.nombre}
              onChange={(e) => setNuevaEsp({ ...nuevaEsp, nombre: e.target.value })}
            />
          </div>
          <div className="field-group">
            <label htmlFor="esp-desc">Descripción</label>
            <input
              id="esp-desc"
              maxLength={200}
              placeholder="Descripción breve..."
              value={nuevaEsp.descripcion}
              onChange={(e) => setNuevaEsp({ ...nuevaEsp, descripcion: e.target.value })}
            />
          </div>
          <div>
            <button type="submit" className="btn-inline" disabled={ocupado}>
              Agregar especialidad
            </button>
          </div>
        </form>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {especialidades.map((e) => (
            <span key={e.id} className="badge-status">{e.nombre}</span>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="module-header">
          <div>
            <h1>Médicos registrados</h1>
            <p className="module-subtitle">Vincula cuentas con rol MEDICO y configura CMP, consultorio y tarifa en S/.</p>
          </div>
        </div>

        {cuentasDisponibles.length > 0 && (
          <form onSubmit={manejarCrearMedico} style={{ marginBottom: '1.5rem', borderBottom: '1px solid #E8EEF5', paddingBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.02rem', marginBottom: '0.75rem' }}>Vincular nueva cuenta médica</h2>
            <div className="form-grid">
              <div className="field-group">
                <label htmlFor="med-usr">Cuenta MEDICO</label>
                <select
                  id="med-usr"
                  value={nuevoMed.usuario}
                  onChange={(e) => setNuevoMed({ ...nuevoMed, usuario: e.target.value })}
                  required
                >
                  {cuentasDisponibles.map((c) => (
                    <option key={c.usuario} value={c.usuario}>{c.nombre} ({c.usuario})</option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label htmlFor="med-esp">Especialidad</label>
                <select
                  id="med-esp"
                  value={nuevoMed.especialidadId}
                  onChange={(e) => setNuevoMed({ ...nuevoMed, especialidadId: e.target.value })}
                  required
                >
                  {especialidades.map((esp) => (
                    <option key={esp.id} value={esp.id}>{esp.nombre}</option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label htmlFor="med-cmp">Código CMP</label>
                <input
                  id="med-cmp"
                  maxLength={20}
                  required
                  placeholder="Ej. 067890"
                  value={nuevoMed.cmp}
                  onChange={(e) => setNuevoMed({ ...nuevoMed, cmp: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label htmlFor="med-cons">Consultorio</label>
                <input
                  id="med-cons"
                  maxLength={40}
                  required
                  placeholder="Ej. 201-B"
                  value={nuevoMed.consultorio}
                  onChange={(e) => setNuevoMed({ ...nuevoMed, consultorio: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label htmlFor="med-tarifa">Tarifa (S/)</label>
                <input
                  id="med-tarifa"
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={nuevoMed.tarifa}
                  onChange={(e) => setNuevoMed({ ...nuevoMed, tarifa: e.target.value })}
                />
              </div>
            </div>
            <div style={{ marginTop: '1rem' }}>
              <button type="submit" className="btn-inline" disabled={ocupado}>
                Guardar perfil médico
              </button>
            </div>
          </form>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Médico</th>
                <th>CMP</th>
                <th>Especialidad</th>
                <th>Consultorio</th>
                <th>Tarifa (S/)</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {medicos.map((m) => {
                const ed = ediciones[m.id] || {
                  especialidadId: String(m.especialidadId),
                  consultorio: m.consultorio,
                  tarifa: String(m.tarifa)
                };
                return (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.nombre}</strong>
                      <div style={{ fontSize: '0.78rem', color: '#5B6B7D' }}>{m.usuario}</div>
                    </td>
                    <td>{m.cmp}</td>
                    <td>
                      <select
                        value={ed.especialidadId}
                        onChange={(e) => setEdiciones((prev) => ({
                          ...prev,
                          [m.id]: { ...ed, especialidadId: e.target.value }
                        }))}
                      >
                        {especialidades.map((esp) => (
                          <option key={esp.id} value={esp.id}>{esp.nombre}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        value={ed.consultorio}
                        onChange={(e) => setEdiciones((prev) => ({
                          ...prev,
                          [m.id]: { ...ed, consultorio: e.target.value }
                        }))}
                        style={{ maxWidth: '120px' }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.01"
                        min="1"
                        value={ed.tarifa}
                        onChange={(e) => setEdiciones((prev) => ({
                          ...prev,
                          [m.id]: { ...ed, tarifa: e.target.value }
                        }))}
                        style={{ maxWidth: '100px' }}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-outline"
                        disabled={ocupado}
                        onClick={() => manejarActualizarMedico(m.id)}
                      >
                        Guardar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </ModuloPlaceholder>
  );
}
