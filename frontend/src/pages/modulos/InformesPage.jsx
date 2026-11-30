import React from 'react';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

export default function InformesPage() {
  return (
    <ModuloPlaceholder codigo="INFORMES">
      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="module-header">
          <div>
            <h1>Informes médicos</h1>
            <p className="module-subtitle">Registro de diagnóstico, indicaciones y consulta de informes emitidos.</p>
          </div>
        </div>

        <form onSubmit={(e) => e.preventDefault()}>
          <div className="form-grid">
            <div className="field-group">
              <label htmlFor="inf-diag">Diagnóstico</label>
              <input id="inf-diag" placeholder="Describe el diagnóstico principal..." />
            </div>
            <div className="field-group">
              <label htmlFor="inf-ind">Indicaciones médicas</label>
              <textarea id="inf-ind" rows="3" placeholder="Tratamiento, dosis y recomendaciones..." />
            </div>
          </div>
          <div style={{ marginTop: '1rem' }}>
            <button type="submit" className="btn-inline">Emitir informe</button>
          </div>
        </form>
      </section>

      <section className="card">
        <h2 style={{ fontSize: '1.1rem', marginBottom: '0.75rem' }}>Informes recientes</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Paciente</th>
                <th>Fecha</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>INF-2026-091</td>
                <td>Lucía Fernández</td>
                <td>2026-11-18</td>
                <td><span className="badge-status ok">Emitido</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </ModuloPlaceholder>
  );
}
