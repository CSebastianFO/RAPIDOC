import React, { useState } from 'react';
import { apiRequest } from '../api/client.js';

function CampoIcono({ tipo }) {
  const trazos = {
    usuario: (
      <>
        <circle cx="12" cy="7" r="3" />
        <path d="M5 21v-2a7 7 0 0 1 14 0v2z" />
      </>
    ),
    clave: (
      <>
        <rect x="5" y="10" width="14" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </>
    ),
    ver: (
      <>
        <path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
    ocultar: (
      <path d="M3 3l18 18M10.5 6.1A11 11 0 0 1 12 6c6 0 10 6 10 6a16 16 0 0 1-3 3.3M6 7.8A18 18 0 0 0 2 12s4 6 10 6a12 12 0 0 0 4-.7" />
    )
  };

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {trazos[tipo]}
    </svg>
  );
}

export default function LoginPage({ onLoginSuccess, initialNotice = null }) {
  const [modo, setModo] = useState('login');
  const [ocupado, setOcupado] = useState(false);
  const [visible, setVisible] = useState(false);
  const [aviso, setAviso] = useState(initialNotice);

  const registro = modo === 'registro';

  function cambiarModo(nuevoModo) {
    if (nuevoModo === modo) return;
    setModo(nuevoModo);
    setVisible(false);
    setAviso(null);
  }

  async function manejarEnvio(evento) {
    evento.preventDefault();
    const formulario = new FormData(evento.currentTarget);
    setOcupado(true);
    setAviso(null);

    try {
      if (registro) {
        const res = await apiRequest('/api/registro', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(formulario))
        });
        if (!res.ok) {
          setAviso({ texto: res.data?.mensaje || 'No se pudo completar la solicitud.', error: true });
          return;
        }
        setModo('login');
        setVisible(false);
        setAviso({ texto: 'Cuenta creada. Ya puedes iniciar sesión.' });
      } else {
        const res = await apiRequest('/api/login', {
          method: 'POST',
          body: new URLSearchParams(formulario)
        });
        if (!res.ok) {
          setAviso({ texto: res.data?.mensaje || 'No se pudo completar la solicitud.', error: true });
          return;
        }
        setVisible(false);
        await onLoginSuccess();
      }
    } catch {
      setAviso({ texto: 'No se pudo conectar con el servidor.', error: true });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <main className="tarjeta">
      <aside className="marca" aria-label="RAPIDOC">
        <svg className="pulso" viewBox="0 0 80 70" aria-hidden="true">
          <path
            fill="#137bb2"
            d="M40 67C27 59 3 42 3 23 3 11 11 3 22 3c8 0 14 4 18 10C44 7 50 3 58 3c11 0 19 8 19 20 0 19-24 36-37 44Z"
          />
          <path
            fill="none"
            stroke="#a5e0f5"
            strokeWidth="1.6"
            strokeLinejoin="round"
            d="M6 35h15l6-8 4 11 4-21 5 37 9-35 5 16h20"
          />
        </svg>
        <strong>RAPIDOC</strong>
        <span>Gestión de citas médicas</span>
      </aside>

      <section className="contenido" aria-busy={ocupado}>
        <div className="auth-tabs" role="tablist" aria-label="Modo de acceso">
          <button
            type="button"
            role="tab"
            aria-selected={!registro}
            className={`auth-tab${!registro ? ' active' : ''}`}
            onClick={() => cambiarModo('login')}
            disabled={ocupado}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={registro}
            className={`auth-tab${registro ? ' active' : ''}`}
            onClick={() => cambiarModo('registro')}
            disabled={ocupado}
          >
            Crear cuenta de paciente
          </button>
        </div>

        <h1>{registro ? 'Crear cuenta de paciente' : 'Iniciar sesión'}</h1>

        {aviso && (
          <p className={aviso.error ? 'aviso error' : 'aviso'} role={aviso.error ? 'alert' : 'status'}>
            {aviso.texto}
          </p>
        )}

        <form key={modo} onSubmit={manejarEnvio}>
          {registro && (
            <label>
              Nombre completo
              <input name="nombre" autoComplete="name" maxLength={100} required />
            </label>
          )}

          <label htmlFor="usuario">Usuario</label>
          <div className="campo">
            <CampoIcono tipo="usuario" />
            <input
              id="usuario"
              name="usuario"
              autoComplete="username"
              maxLength={40}
              pattern={registro ? '[A-Za-z0-9._\\-]{3,40}' : undefined}
              title={registro ? '3 a 40 caracteres. Usa letras, números, punto, guion o guion bajo.' : undefined}
              placeholder="Ingresa tu usuario"
              required
            />
          </div>

          <label htmlFor="clave">Contraseña</label>
          <div className="campo clave">
            <CampoIcono tipo="clave" />
            <input
              id="clave"
              name="clave"
              type={visible ? 'text' : 'password'}
              autoComplete={registro ? 'new-password' : 'current-password'}
              minLength={registro ? 10 : undefined}
              maxLength={72}
              required
              placeholder={registro ? 'Al menos 10 caracteres' : 'Ingresa tu contraseña'}
            />
            <button
              type="button"
              className="ver"
              aria-controls="clave"
              aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              onClick={() => setVisible(!visible)}
            >
              <CampoIcono tipo={visible ? 'ocultar' : 'ver'} />
            </button>
          </div>

          <button type="submit" className="btn-primary" disabled={ocupado}>
            {registro ? 'Registrarme' : 'Ingresar'}
          </button>
        </form>
      </section>
    </main>
  );
}
