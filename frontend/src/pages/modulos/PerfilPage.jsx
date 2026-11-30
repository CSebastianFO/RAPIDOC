import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../api/client.js';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

export default function PerfilPage({ usuario, codigo = 'MIS_DATOS' }) {
  const [perfil, setPerfil] = useState({
    usuario: usuario?.usuario || '',
    nombre: usuario?.nombre || '',
    rol: usuario?.rol || ''
  });
  const [claveActual, setClaveActual] = useState('');
  const [claveNueva, setClaveNueva] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null);

  useEffect(() => {
    apiRequest('/api/perfil').then((res) => {
      if (res.ok && res.data) {
        setPerfil(res.data);
      }
    });
  }, []);

  async function manejarCambioClave(e) {
    e.preventDefault();
    setOcupado(true);
    setAviso(null);
    try {
      const res = await apiRequest('/api/perfil/clave', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claveActual, claveNueva })
      });
      if (!res.ok) {
        setAviso({ texto: res.data?.message || res.data?.mensaje || 'No se pudo actualizar la contraseña.', error: true });
        return;
      }
      setClaveActual('');
      setClaveNueva('');
      setAviso({ texto: res.data?.mensaje || 'Contraseña actualizada correctamente.' });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <ModuloPlaceholder codigo={codigo}>
      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="module-header">
          <div>
            <h1>Mi perfil</h1>
            <p className="module-subtitle">Información de tu cuenta y actualización segura de contraseña.</p>
          </div>
        </div>

        <div className="form-grid" style={{ marginBottom: '1.5rem' }}>
          <div className="field-group">
            <label htmlFor="perf-nombre">Nombre completo</label>
            <input id="perf-nombre" value={perfil.nombre} disabled />
          </div>
          <div className="field-group">
            <label htmlFor="perf-usuario">Usuario</label>
            <input id="perf-usuario" value={perfil.usuario} disabled />
          </div>
          <div className="field-group">
            <label htmlFor="perf-rol">Rol asignado</label>
            <input id="perf-rol" value={perfil.rol} disabled />
          </div>
        </div>

        {aviso && (
          <div
            className={aviso.error ? 'aviso error' : 'aviso'}
            role={aviso.error ? 'alert' : 'status'}
            style={{ marginBottom: '1rem' }}
          >
            {aviso.texto}
          </div>
        )}

        <form onSubmit={manejarCambioClave}>
          <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>Cambiar contraseña</h2>
          <div className="form-grid">
            <div className="field-group">
              <label htmlFor="perf-actual">Contraseña actual</label>
              <input
                id="perf-actual"
                type="password"
                required
                value={claveActual}
                onChange={(e) => setClaveActual(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label htmlFor="perf-nueva">Nueva contraseña</label>
              <input
                id="perf-nueva"
                type="password"
                minLength={10}
                maxLength={72}
                required
                placeholder="Mínimo 10 caracteres"
                value={claveNueva}
                onChange={(e) => setClaveNueva(e.target.value)}
              />
            </div>
          </div>
          <div style={{ marginTop: '1rem' }}>
            <button type="submit" className="btn-inline" disabled={ocupado}>
              {ocupado ? 'Actualizando...' : 'Actualizar contraseña'}
            </button>
          </div>
        </form>
      </section>
    </ModuloPlaceholder>
  );
}
