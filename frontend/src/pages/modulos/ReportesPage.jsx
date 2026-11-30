import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client.js';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

export default function ReportesPage() {
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const construirQuery = useCallback((d, h) => {
    const params = new URLSearchParams();
    if (d) params.set('desde', d);
    if (h) params.set('hasta', h);
    const qs = params.toString();
    return qs ? `?${qs}` : '';
  }, []);

  const cargarResumen = useCallback(async (d, h) => {
    setCargando(true);
    setError(null);
    const res = await apiRequest(`/api/reportes/resumen${construirQuery(d, h)}`);
    if (res.ok && res.data) {
      setResumen(res.data);
    } else {
      setError(res.data?.message || 'No se pudieron cargar los indicadores.');
    }
    setCargando(false);
  }, [construirQuery]);

  useEffect(() => {
    cargarResumen('', '');
  }, [cargarResumen]);

  function manejarActualizar(e) {
    e.preventDefault();
    cargarResumen(desde, hasta);
  }

  function descargarCsv() {
    window.location.assign(`/api/reportes/exportar.csv${construirQuery(desde, hasta)}`);
  }

  const citas = resumen?.citas || {};
  const porEstado = citas.porEstado || {};
  const finanzas = resumen?.finanzas || {};
  const porMetodo = finanzas.porMetodo || {};
  const rendimiento = resumen?.rendimientoMedicos || [];

  return (
    <ModuloPlaceholder codigo="REPORTES">
      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="module-header">
          <div>
            <h1>Reportes e indicadores de gestión</h1>
            <p className="module-subtitle">Monitoreo operativo de citas, atención de urgencias y recaudación.</p>
          </div>
          <button type="button" className="btn-outline" onClick={descargarCsv} disabled={cargando}>
            Exportar CSV
          </button>
        </div>

        <form className="filter-bar" onSubmit={manejarActualizar}>
          <div className="field-group">
            <label htmlFor="rep-desde">Desde</label>
            <input id="rep-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
          </div>
          <div className="field-group">
            <label htmlFor="rep-hasta">Hasta</label>
            <input id="rep-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
          </div>
          <div>
            <button type="submit" className="btn-inline" disabled={cargando}>
              {cargando ? 'Actualizando...' : 'Actualizar'}
            </button>
          </div>
        </form>

        {error && <p className="aviso error" role="alert">{error}</p>}
      </section>

      {resumen && (
        <>
          <div className="grid-cards" style={{ marginBottom: '1.25rem' }}>
            <article className="quick-card">
              <span className="module-badge">CITAS</span>
              <h3>Total de Citas</h3>
              <p style={{ fontSize: '1.75rem', fontWeight: 700, color: '#153B63' }}>{citas.total ?? 0}</p>
              <p>Pendientes: {porEstado.PENDIENTE ?? 0} · Confirmadas: {porEstado.CONFIRMADA ?? 0}</p>
            </article>
            <article className="quick-card">
              <span className="module-badge">ATENCIÓN</span>
              <h3>Citas Atendidas</h3>
              <p style={{ fontSize: '1.75rem', fontWeight: 700, color: '#19553E' }}>{porEstado.ATENDIDA ?? 0}</p>
              <p>Canceladas: {porEstado.CANCELADA ?? 0}</p>
            </article>
            <article className="quick-card">
              <span className="module-badge">SC-003</span>
              <h3>Urgencias Atendidas</h3>
              <p style={{ fontSize: '1.75rem', fontWeight: 700, color: '#8A4B08' }}>{citas.urgenciasAtendidas ?? 0}</p>
              <p>Total prioritarias: {citas.urgencias ?? 0}</p>
            </article>
            <article className="quick-card">
              <span className="module-badge">FINANZAS</span>
              <h3>Ingresos Recaudados</h3>
              <p style={{ fontSize: '1.75rem', fontWeight: 700, color: '#1877F2' }}>
                S/ {Number(finanzas.recaudacionTotal ?? 0).toFixed(2)}
              </p>
              <p>Pendiente de cobro: S/ {Number(finanzas.montoPendiente ?? 0).toFixed(2)}</p>
            </article>
          </div>

          <section className="card" style={{ marginBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.1rem', marginBottom: '0.85rem' }}>Recaudación por Método de Pago</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Método de pago</th>
                    <th>Monto recaudado</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(porMetodo).map(([metodo, monto]) => (
                    <tr key={metodo}>
                      <td><strong>{metodo}</strong></td>
                      <td>S/ {Number(monto).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <h2 style={{ fontSize: '1.1rem', marginBottom: '0.85rem' }}>Actividad por Médico y Especialidad</h2>
            {rendimiento.length === 0 ? (
              <p className="module-subtitle">Sin registros médicos para el rango seleccionado.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Médico</th>
                      <th>Especialidad</th>
                      <th>Citas atendidas</th>
                      <th>Monto recaudado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rendimiento.map((fila) => (
                      <tr key={`${fila.medicoNombre}-${fila.especialidad}`}>
                        <td><strong>{fila.medicoNombre}</strong></td>
                        <td>{fila.especialidad}</td>
                        <td>{fila.citasAtendidas}</td>
                        <td>S/ {Number(fila.montoRecaudado).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </ModuloPlaceholder>
  );
}
