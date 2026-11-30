const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export async function apiRequest(ruta, opciones = {}) {
  const method = (opciones.method || 'GET').toUpperCase();
  const headers = new Headers(opciones.headers || {});

  if (MUTATING_METHODS.has(method)) {
    const csrfRes = await fetch('/api/csrf', { credentials: 'include' });
    if (csrfRes.ok) {
      const { cabecera, token } = await csrfRes.json();
      if (cabecera && token) {
        headers.set(cabecera, token);
      }
    }
  }

  const respuesta = await fetch(ruta, {
    ...opciones,
    method,
    headers,
    credentials: 'include'
  });

  const tipo = respuesta.headers.get('content-type') || '';
  const data = tipo.includes('application/json') ? await respuesta.json() : null;

  return {
    ok: respuesta.ok,
    status: respuesta.status,
    data
  };
}
