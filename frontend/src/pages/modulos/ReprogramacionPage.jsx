import React, { useState } from 'react';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

export default function ReprogramacionPage() {
  const [medico, setMedico] = useState('Dra. Valeria Mendoza');
  const [fecha, setFecha] = useState('2026-11-25');

  return (
    <ModuloPlaceholder codigo="REPROGRAMACION">
      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="module-header">
          <div>
            <h1>Reprogramación masiva</h1>
            <p className="module-subtitle">Selecciona el médico y la fecha afectada para reubicar citas.</p>
          </div>
        </div>

        <div className="filter-bar">
          <div className="field-group">
            <label htmlFor="rep-medico">Médico</label>
            <select id="rep-medico" value={medico} onChange={(e) => setMedico(e.target.value)}>
              <option>Dra. Valeria Mendoza</option>
              <option>Dr. Carlos Paredes</option>
            </select>
          </div>
          <div className="field-group">
            <label htmlFor="rep-fecha">Fecha afectada</label>
            <input id="rep-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <div>
            <button type="button" className="btn-inline">Proponer nuevos horarios</button>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Cita</th>
                <th>Paciente</th>
                <th>Horario actual</th>
                <th>Nuevo horario propuesto</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>CIT-1042</td>
                <td>Lucía Fernández</td>
                <td>{fecha} · 09:00</td>
                <td><span className="badge-status">2026-11-27 · 09:00</span></td>
              </tr>
              <tr>
                <td>CIT-1045</td>
                <td>Mateo Quispe</td>
                <td>{fecha} · 10:00</td>
                <td><span className="badge-status">2026-11-27 · 10:00</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </ModuloPlaceholder>
  );
}
