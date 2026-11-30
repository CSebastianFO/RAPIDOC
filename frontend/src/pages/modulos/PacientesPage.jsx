import React, { useState } from 'react';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

export default function PacientesPage() {
  const [busqueda, setBusqueda] = useState('');

  return (
    <ModuloPlaceholder codigo="PACIENTES">
      <section className="card">
        <div className="module-header">
          <div>
            <h1>Pacientes del día</h1>
            <p className="module-subtitle">Control de asistencia y estado de atención de pacientes citados.</p>
          </div>
          <div className="field-group" style={{ minWidth: '240px' }}>
            <label htmlFor="pac-buscar">Buscar paciente</label>
            <input
              id="pac-buscar"
              placeholder="Nombre o documento..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Hora</th>
                <th>Paciente</th>
                <th>Motivo</th>
                <th>Asistencia</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>09:00</td>
                <td>Lucía Fernández</td>
                <td>Control general</td>
                <td><span className="badge-status ok">En sala</span></td>
              </tr>
              <tr>
                <td>09:30</td>
                <td>Mateo Quispe</td>
                <td>Evaluación preventiva</td>
                <td><span className="badge-status warn">Pendiente</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </ModuloPlaceholder>
  );
}
