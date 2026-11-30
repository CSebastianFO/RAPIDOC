import React from 'react';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

export default function PagosPage() {
  return (
    <ModuloPlaceholder codigo="PAGOS">
      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="module-header">
          <div>
            <h1>Pagos y comprobantes</h1>
            <p className="module-subtitle">Resumen de pagos pendientes, confirmados y emisión de comprobantes.</p>
          </div>
          <button type="button" className="btn-inline">Registrar pago</button>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Comprobante</th>
                <th>Concepto</th>
                <th>Fecha</th>
                <th>Monto</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>B001-00412</td>
                <td>Consulta Medicina General</td>
                <td>2026-11-24</td>
                <td>S/ 80.00</td>
                <td><span className="badge-status warn">Pendiente</span></td>
              </tr>
              <tr>
                <td>B001-00389</td>
                <td>Consulta Cardiología</td>
                <td>2026-11-10</td>
                <td>S/ 120.00</td>
                <td><span className="badge-status ok">Confirmado</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </ModuloPlaceholder>
  );
}
