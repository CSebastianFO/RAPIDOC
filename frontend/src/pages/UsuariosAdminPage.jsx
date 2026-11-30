import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import ModuloPlaceholder from '../components/ModuloPlaceholder.jsx';

const ROLES_DEFECTO = ['PACIENTE', 'MEDICO', 'ASISTENTE', 'ADMINISTRADOR'];

function extraerError(data, fallback) {
  return data?.mensaje || data?.message || data?.error || fallback;
}

export default function UsuariosAdminPage({ onRefreshSession }) {
  const [tab, setTab] = useState('cuentas');
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  // Estado Pestaña 1: Cuentas
  const [usuarios, setUsuarios] = useState([]);
  const [nuevoUsuario, setNuevoUsuario] = useState({
    nombre: '',
    usuario: '',
    clave: '',
    rol: 'PACIENTE'
  });

  // Estado Pestaña 2: Permisos
  const [roles, setRoles] = useState(ROLES_DEFECTO);
  const [modulos, setModulos] = useState([]);
  const [matrizInicial, setMatrizInicial] = useState({});
  const [matrizActual, setMatrizActual] = useState({});

  const cargarUsuarios = useCallback(async () => {
    const res = await apiRequest('/api/admin/usuarios');
    if (res.ok && Array.isArray(res.data)) {
      setUsuarios(res.data);
    } else if (!res.ok) {
      setAviso({ texto: extraerError(res.data, 'No se pudo cargar la lista de usuarios.'), error: true });
    }
  }, []);

  const cargarPermisos = useCallback(async () => {
    const res = await apiRequest('/api/admin/permisos');
    if (res.ok && res.data) {
      setRoles(res.data.roles || ROLES_DEFECTO);
      setModulos(res.data.modulos || []);
      const matriz = res.data.matriz || {};
      setMatrizInicial(matriz);
      setMatrizActual(matriz);
    } else if (!res.ok) {
      setAviso({ texto: extraerError(res.data, 'No se pudo cargar la matriz de permisos.'), error: true });
    }
  }, []);

  useEffect(() => {
    cargarUsuarios();
    cargarPermisos();
  }, [cargarUsuarios, cargarPermisos]);

  async function manejarCrearUsuario(evento) {
    evento.preventDefault();
    setOcupado(true);
    setAviso(null);
    try {
      const res = await apiRequest('/api/admin/usuarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nuevoUsuario)
      });
      if (!res.ok) {
        setAviso({ texto: extraerError(res.data, 'No se pudo crear la cuenta.'), error: true });
        return;
      }
      setNuevoUsuario({ nombre: '', usuario: '', clave: '', rol: 'PACIENTE' });
      await cargarUsuarios();
      setAviso({ texto: `Cuenta "${res.data.usuario}" creada correctamente.` });
    } finally {
      setOcupado(false);
    }
  }

  async function manejarCambioRol(usuarioTarget, nuevoRol) {
    setOcupado(true);
    setAviso(null);
    try {
      const res = await apiRequest(`/api/admin/usuarios/${encodeURIComponent(usuarioTarget)}/rol`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rol: nuevoRol })
      });
      if (!res.ok) {
        setAviso({ texto: extraerError(res.data, 'No se pudo actualizar el rol.'), error: true });
        return;
      }
      await cargarUsuarios();
      setAviso({ texto: `Rol de "${usuarioTarget}" actualizado a ${nuevoRol}.` });
    } finally {
      setOcupado(false);
    }
  }

  function togglePermiso(rol, codigoModulo, soloAdmin) {
    if (soloAdmin || codigoModulo === 'USUARIOS') {
      return;
    }
    setMatrizActual((prev) => {
      const lista = prev[rol] || [];
      const existe = lista.includes(codigoModulo);
      const actualizada = existe
        ? lista.filter((c) => c !== codigoModulo)
        : [...lista, codigoModulo];
      return { ...prev, [rol]: actualizada };
    });
  }

  async function manejarGuardarPermisos() {
    setOcupado(true);
    setAviso(null);
    try {
      const rolesModificados = roles.filter((rol) => {
        const orig = [...(matrizInicial[rol] || [])].sort().join(',');
        const curr = [...(matrizActual[rol] || [])].sort().join(',');
        return orig !== curr;
      });

      if (rolesModificados.length === 0) {
        setAviso({ texto: 'No hay cambios pendientes en los permisos.' });
        return;
      }

      for (const rol of rolesModificados) {
        const res = await apiRequest('/api/admin/permisos', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rol, modulos: matrizActual[rol] || [] })
        });
        if (!res.ok) {
          setAviso({ texto: extraerError(res.data, `Error al guardar permisos para ${rol}.`), error: true });
          return;
        }
      }

      await cargarPermisos();
      if (onRefreshSession) {
        await onRefreshSession();
      }
      setAviso({ texto: 'Permisos actualizados correctamente.' });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <ModuloPlaceholder codigo="USUARIOS">
      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="module-header">
          <div>
            <h1>Usuarios y permisos</h1>
            <p className="module-subtitle">Administración de cuentas y matriz de acceso por perfil.</p>
          </div>
          <div className="auth-tabs" style={{ marginBottom: 0, minWidth: '320px' }} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'cuentas'}
              className={`auth-tab${tab === 'cuentas' ? ' active' : ''}`}
              onClick={() => { setTab('cuentas'); setAviso(null); }}
            >
              Cuentas de Usuario
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'permisos'}
              className={`auth-tab${tab === 'permisos' ? ' active' : ''}`}
              onClick={() => { setTab('permisos'); setAviso(null); }}
            >
              Permisos por Perfil
            </button>
          </div>
        </div>

        {aviso && (
          <p className={aviso.error ? 'aviso error' : 'aviso'} role={aviso.error ? 'alert' : 'status'}>
            {aviso.texto}
          </p>
        )}

        {tab === 'cuentas' ? (
          <>
            <form onSubmit={manejarCrearUsuario} style={{ marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.05rem', marginBottom: '0.85rem' }}>Crear nueva cuenta</h2>
              <div className="form-grid">
                <div className="field-group">
                  <label htmlFor="adm-nombre">Nombre completo</label>
                  <input
                    id="adm-nombre"
                    maxLength={100}
                    required
                    value={nuevoUsuario.nombre}
                    onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, nombre: e.target.value })}
                    placeholder="Ej. Ana Torres"
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="adm-usuario">Usuario</label>
                  <input
                    id="adm-usuario"
                    maxLength={40}
                    required
                    value={nuevoUsuario.usuario}
                    onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, usuario: e.target.value })}
                    placeholder="ej. ana.torres"
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="adm-clave">Contraseña</label>
                  <input
                    id="adm-clave"
                    type="password"
                    minLength={10}
                    maxLength={72}
                    required
                    value={nuevoUsuario.clave}
                    onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, clave: e.target.value })}
                    placeholder="Mínimo 10 caracteres"
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="adm-rol">Rol</label>
                  <select
                    id="adm-rol"
                    value={nuevoUsuario.rol}
                    onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, rol: e.target.value })}
                  >
                    {ROLES_DEFECTO.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div style={{ marginTop: '1rem' }}>
                <button type="submit" className="btn-inline" disabled={ocupado}>
                  Crear cuenta
                </button>
              </div>
            </form>

            <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>Cuentas existentes</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Usuario</th>
                    <th>Nombre completo</th>
                    <th>Rol</th>
                  </tr>
                </thead>
                <tbody>
                  {usuarios.map((u) => (
                    <tr key={u.usuario}>
                      <td><strong>{u.usuario}</strong></td>
                      <td>{u.nombre}</td>
                      <td>
                        <select
                          aria-label={`Rol de ${u.usuario}`}
                          value={u.rol}
                          disabled={ocupado}
                          onChange={(e) => manejarCambioRol(u.usuario, e.target.value)}
                          style={{
                            padding: '0.38rem 0.6rem',
                            borderRadius: '8px',
                            border: '1px solid #b8c9db',
                            font: 'inherit',
                            background: '#FCFDFF'
                          }}
                        >
                          {ROLES_DEFECTO.map((r) => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            <div className="table-wrap" style={{ marginBottom: '1.25rem' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Módulo</th>
                    {roles.map((rol) => (
                      <th key={rol} style={{ textAlign: 'center' }}>{rol}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {modulos.map((mod) => {
                    const bloqueado = mod.soloAdmin || mod.codigo === 'USUARIOS';
                    return (
                      <tr key={mod.codigo}>
                        <td>
                          <strong>{mod.nombre}</strong>
                          <span style={{ marginLeft: '0.5rem', fontSize: '0.75rem', color: '#5B6B7D' }}>
                            ({mod.codigo})
                          </span>
                        </td>
                        {roles.map((rol) => {
                          const activo = bloqueado
                            ? rol === 'ADMINISTRADOR'
                            : (matrizActual[rol] || []).includes(mod.codigo);
                          return (
                            <td key={rol} style={{ textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                aria-label={`${mod.nombre} para ${rol}`}
                                checked={activo}
                                disabled={ocupado || bloqueado}
                                onChange={() => togglePermiso(rol, mod.codigo, bloqueado)}
                                style={{ width: '18px', height: '18px', cursor: bloqueado ? 'not-allowed' : 'pointer' }}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              className="btn-inline"
              disabled={ocupado}
              onClick={manejarGuardarPermisos}
            >
              Guardar permisos
            </button>
          </>
        )}
      </section>
    </ModuloPlaceholder>
  );
}
