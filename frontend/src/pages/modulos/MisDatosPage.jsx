import React from 'react';
import ModuloPlaceholder from '../../components/ModuloPlaceholder.jsx';

export default function MisDatosPage({ usuario }) {
  return (
    <ModuloPlaceholder codigo="MIS_DATOS">
      <section className="card">
        <div className="module-header">
          <div>
            <h1>Mis datos</h1>
            <p className="module-subtitle">Actualiza tu información de contacto y seguridad de acceso.</p>
          </div>
        </div>

        <form onSubmit={(e) => e.preventDefault()}>
          <div className="form-grid">
            <div className="field-group">
              <label htmlFor="md-nombre">Nombre completo</label>
              <input id="md-nombre" defaultValue={usuario?.nombre || ''} />
            </div>
            <div className="field-group">
              <label htmlFor="md-usuario">Usuario</label>
              <input id="md-usuario" defaultValue={usuario?.usuario || ''} disabled />
            </div>
            <div className="field-group">
              <label htmlFor="md-correo">Correo electrónico</label>
              <input id="md-correo" type="email" placeholder="correo@ejemplo.com" />
            </div>
            <div className="field-group">
              <label htmlFor="md-telefono">Teléfono</label>
              <input id="md-telefono" type="tel" placeholder="999 999 999" />
            </div>
            <div className="field-group">
              <label htmlFor="md-clave">Nueva contraseña</label>
              <input id="md-clave" type="password" placeholder="Mínimo 10 caracteres" />
            </div>
          </div>

          <div style={{ marginTop: '1.25rem' }}>
            <button type="submit" className="btn-inline">Guardar cambios</button>
          </div>
        </form>
      </section>
    </ModuloPlaceholder>
  );
}
