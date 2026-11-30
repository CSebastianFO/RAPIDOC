import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';

export default function ModuloPlaceholder({ codigo, children }) {
  const [estado, setEstado] = useState({ cargando: true, permitido: false, error: null });

  useEffect(() => {
    let cancelado = false;
    setEstado({ cargando: true, permitido: false, error: null });

    apiRequest(`/api/modulos/${encodeURIComponent(codigo)}/estado`)
      .then((res) => {
        if (cancelado) return;
        if (res.status === 403 || !res.ok) {
          setEstado({
            cargando: false,
            permitido: false,
            error: res.data?.error || 'No tienes permisos para acceder a este módulo.'
          });
          return;
        }
        setEstado({ cargando: false, permitido: true, error: null });
      })
      .catch(() => {
        if (!cancelado) {
          setEstado({
            cargando: false,
            permitido: false,
            error: 'No se pudo verificar el acceso al módulo.'
          });
        }
      });

    return () => {
      cancelado = true;
    };
  }, [codigo]);

  if (estado.cargando) {
    return (
      <section className="card">
        <p className="module-subtitle">Verificando permisos del módulo...</p>
      </section>
    );
  }

  if (!estado.permitido) {
    return (
      <section className="card" role="alert">
        <span className="module-badge">{codigo}</span>
        <h1>Acceso restringido a este módulo</h1>
        <p className="module-subtitle">{estado.error}</p>
      </section>
    );
  }

  return (
    <div>
      <div className="module-banner" role="status">
        <span>Módulo habilitado — Estructura lista para integración de datos</span>
      </div>
      {children}
    </div>
  );
}
