import React, { useState } from 'react';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

export default function HistorialPage() {
  const [consulta, setConsulta] = useState('');

  return (
    <ModuloPlaceholder codigo="HISTORIAL">
      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="module-header">
          <div>
            <h1>Historial clínico</h1>
            <p className="module-subtitle">Consulta antecedentes, alergias y atenciones previas del paciente.</p>
          </div>
        </div>

        <div className="filter-bar">
          <div className="field-group">
            <label htmlFor="hc-buscar">Buscar paciente</label>
            <input
              id="hc-buscar"
              placeholder="Ingresa nombre o código de historia..."
              value={consulta}
              onChange={(e) => setConsulta(e.target.value)}
            />
          </div>
          <div>
            <button type="button" className="btn-inline">Consultar historial</button>
          </div>
        </div>
      </section>

      <div className="grid-cards">
        <article className="quick-card">
          <h3>Antecedentes</h3>
          <p>Hipertensión controlada · Sin cirugías recientes.</p>
        </article>
        <article className="quick-card">
          <h3>Alergias</h3>
          <p>Penicilina (registrada en evaluación inicial).</p>
        </article>
        <article className="quick-card">
          <h3>Consultas previas</h3>
          <p>Última atención: 10/11/2026 — Medicina General.</p>
        </article>
      </div>
    </ModuloPlaceholder>
  );
}
