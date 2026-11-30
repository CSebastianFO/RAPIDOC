import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../../api/client.js';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

function proximoDiaHabil() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  while (d.getDay() === 0 || d.getDay() === 6) {
    d.setDate(d.getDate() + 1);
  }
  return d.toISOString().slice(0, 10);
}

function diaSemanaDeFecha(fechaStr) {
  if (!fechaStr) return 1;
  const [y, m, d] = fechaStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const jsDay = dt.getDay();
  return jsDay === 0 ? 7 : jsDay;
}

export default function MisCitasPage({ medicoInicial = null }) {
  const [medicos, setMedicos] = useState([]);
  const [citas, setCitas] = useState([]);
  const [medicoId, setMedicoId] = useState(medicoInicial?.id ? String(medicoInicial.id) : '');
  const [fecha, setFecha] = useState(proximoDiaHabil);
  const [hora, setHora] = useState('09:00');
  const [motivo, setMotivo] = useState('');
  const [urgencia, setUrgencia] = useState('NORMAL');
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null);

  const cargarDatos = useCallback(async () => {
    const [resMed, resCitas] = await Promise.all([
      apiRequest('/api/medicos'),
      apiRequest('/api/citas/mias')
    ]);
    if (resMed.ok && Array.isArray(resMed.data)) {
      setMedicos(resMed.data);
      if (!medicoId && resMed.data.length > 0) {
        setMedicoId(String(medicoInicial?.id || resMed.data[0].id));
      }
    }
    if (resCitas.ok && Array.isArray(resCitas.data)) {
      setCitas(resCitas.data);
    }
  }, [medicoId, medicoInicial]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  useEffect(() => {
    if (medicoInicial?.id) {
      setMedicoId(String(medicoInicial.id));
    }
  }, [medicoInicial]);

  const medicoActual = useMemo(
    () => medicos.find((m) => String(m.id) === String(medicoId)),
    [medicos, medicoId]
  );

  const horariosDisponibles = useMemo(() => {
    if (!medicoActual?.horarios) return [];
    const dia = diaSemanaDeFecha(fecha);
    const delDia = medicoActual.horarios.filter((h) => h.diaSemana === dia).map((h) => h.hora);
    return delDia;
  }, [medicoActual, fecha]);

  useEffect(() => {
    if (horariosDisponibles.length > 0 && !horariosDisponibles.includes(hora)) {
      setHora(horariosDisponibles[0]);
    }
  }, [horariosDisponibles, hora]);

  async function manejarReserva(e) {
    e.preventDefault();
    setOcupado(true);
    setAviso(null);
    try {
      const res = await apiRequest('/api/citas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medicoId: Number(medicoId),
          fecha,
          hora,
          motivo,
          urgencia
        })
      });
      if (!res.ok) {
        setAviso({ texto: res.data?.message || res.data?.mensaje || 'No se pudo reservar la cita.', error: true });
        return;
      }
      setMotivo('');
      await cargarDatos();
      setAviso({ texto: `Cita reservada para el ${fecha} a las ${hora}.` });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <ModuloPlaceholder codigo="MIS_CITAS">
      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="module-header">
          <div>
            <h1>Mis citas</h1>
            <p className="module-subtitle">Reserva una nueva cita médica y consulta tus reservas registradas.</p>
          </div>
        </div>

        <div className="stepper" aria-label="Pasos de reserva">
          <span className="step-pill active">1. Médico</span>
          <span className="step-pill active">2. Fecha y hora</span>
          <span className="step-pill active">3. Confirmación</span>
        </div>

        {aviso && (
          <p className={aviso.error ? 'aviso error' : 'aviso'} role={aviso.error ? 'alert' : 'status'}>
            {aviso.texto}
          </p>
        )}

        <form onSubmit={manejarReserva}>
          <div className="form-grid">
            <div className="field-group">
              <label htmlFor="mc-medico">Médico</label>
              <select id="mc-medico" value={medicoId} onChange={(e) => setMedicoId(e.target.value)} required>
                {medicos.map((m) => (
                  <option key={m.id} value={m.id}>{m.nombre} — {m.especialidad}</option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label htmlFor="mc-fecha">Fecha</label>
              <input id="mc-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
            </div>
            <div className="field-group">
              <label htmlFor="mc-urgencia">Prioridad / Urgencia</label>
              <select id="mc-urgencia" value={urgencia} onChange={(e) => setUrgencia(e.target.value)}>
                <option value="NORMAL">Normal</option>
                <option value="PREFERENTE">Preferente</option>
                <option value="URGENTE">Urgente</option>
              </select>
            </div>
            <div className="field-group" style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="mc-motivo">Motivo de consulta</label>
              <input
                id="mc-motivo"
                maxLength={255}
                required
                placeholder="Describe brevemente tus síntomas o motivo..."
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />
            </div>
          </div>

          <div style={{ marginTop: '1rem' }}>
            <strong>Horarios disponibles para la fecha</strong>
            {horariosDisponibles.length === 0 ? (
              <p className="module-subtitle">Sin horarios en la fecha seleccionada (elige un día hábil de lunes a viernes).</p>
            ) : (
              <div className="slot-grid">
                {horariosDisponibles.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    className="slot-btn"
                    onClick={() => setHora(slot)}
                    aria-pressed={hora === slot}
                    style={hora === slot ? { background: 'var(--color-primary)', color: '#fff', borderColor: 'var(--color-primary)' } : undefined}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ marginTop: '1.25rem' }}>
            <button type="submit" className="btn-inline" disabled={ocupado || !medicoId || horariosDisponibles.length === 0}>
              {ocupado ? 'Reservando...' : `Confirmar cita (${hora})`}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <h2 style={{ fontSize: '1.1rem', marginBottom: '0.85rem' }}>Mis citas programadas</h2>
        {citas.length === 0 ? (
          <p className="module-subtitle">Aún no tienes citas registradas.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Hora</th>
                  <th>Médico</th>
                  <th>Especialidad</th>
                  <th>Urgencia</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {citas.map((c) => (
                  <tr key={c.id}>
                    <td>{c.fecha}</td>
                    <td>{c.hora}</td>
                    <td>{c.medicoNombre}</td>
                    <td>{c.especialidad}</td>
                    <td><span className={`badge-status${c.urgencia === 'URGENTE' ? ' warn' : ''}`}>{c.urgencia}</span></td>
                    <td><span className={`badge-status${c.estado === 'CONFIRMADA' || c.estado === 'ATENDIDA' ? ' ok' : ''}`}>{c.estado}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </ModuloPlaceholder>
  );
}
