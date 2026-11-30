import React from 'react';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

export default function InterconsultasPage() {
  return (
    <ModuloPlaceholder codigo="INTERCONSULTAS">
      <section className="card">
        <div className="module-header">
          <div>
            <h1>Interconsultas</h1>
            <p className="module-subtitle">Derivación clínica hacia otra especialidad médica.</p>
          </div>
        </div>

        <form onSubmit={(e) => e.preventDefault()}>
          <div className="form-grid">
            <div className="field-group">
              <label htmlFor="ic-esp">Especialidad destino</label>
              <select id="ic-esp" defaultValue="Cardiología">
                <option>Cardiología</option>
                <option>Neurología</option>
                <option>Endocrinología</option>
                <option>Dermatología</option>
              </select>
            </div>
            <div className="field-group">
              <label htmlFor="ic-estado">Estado</label>
              <select id="ic-estado" defaultValue="Pendiente">
                <option>Pendiente</option>
                <option>Programada</option>
                <option>Atendida</option>
              </select>
            </div>
            <div className="field-group" style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="ic-motivo">Motivo de derivación</label>
              <textarea id="ic-motivo" rows="3" placeholder="Detalle clínico y prioridad de la interconsulta..." />
            </div>
          </div>

          <div style={{ marginTop: '1rem' }}>
            <button type="submit" className="btn-inline">Registrar interconsulta</button>
          </div>
        </form>
      </section>
    </ModuloPlaceholder>
  );
}
