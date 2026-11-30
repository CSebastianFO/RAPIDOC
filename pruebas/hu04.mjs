import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base = process.env.RAPIDOC_TEST_URL || 'http://localhost:8080';
const medico = process.env.RAPIDOC_MEDICO_USUARIO;
const claveMedico = process.env.RAPIDOC_MEDICO_CLAVE;
if (!medico || !claveMedico) throw new Error('Define las credenciales del médico de pruebas.');

function cliente() {
  let cookie = '';
  return async function solicitar(ruta, opciones = {}, usaCsrf = true) {
    const headers = new Headers(opciones.headers);
    if (opciones.method === 'POST' && usaCsrf) {
      const respuesta = await solicitar('/api/csrf');
      assert.equal(respuesta.status, 200);
      const { cabecera, token } = await respuesta.json();
      headers.set(cabecera, token);
    }
    if (cookie) headers.set('Cookie', cookie);
    const respuesta = await fetch(base + ruta, { ...opciones, headers, redirect: 'manual' });
    for (const valor of respuesta.headers.getSetCookie()) {
      if (valor.startsWith('JSESSIONID=')) cookie = valor.split(';', 1)[0];
    }
    return respuesta;
  };
}

const login = (cliente, usuario, clave) => cliente('/api/login', {
  method: 'POST', body: new URLSearchParams({ usuario, clave })
});
const registrar = (cliente, datos) => cliente('/api/registro', {
  method: 'POST', body: JSON.stringify(datos), headers: { 'Content-Type': 'application/json' }
});
async function caso(titulo, prueba) {
  await prueba();
  console.log('OK ' + titulo);
}

const anonimo = cliente();
const paciente = cliente();
const profesional = cliente();
const datos = {
  usuario: 'paciente-' + randomUUID().slice(0, 12),
  nombre: 'Paciente de prueba',
  clave: 'Paciente-Prueba-123'
};

await caso('Pantalla inicial disponible', async () => {
  const respuesta = await anonimo('/');
  assert.equal(respuesta.status, 200);
  const html = await respuesta.text();
  assert.match(html, /RAPIDOC/);
  const script = html.match(/src="(\/assets\/[^"]+\.js)"/);
  assert.ok(script);
  assert.equal((await anonimo(script[1])).status, 200);
});
await caso('Sin sesión, el área médica y el perfil devuelven 401', async () => {
  assert.equal((await anonimo('/api/medico')).status, 401);
  assert.equal((await anonimo('/api/sesion')).status, 401);
});
await caso('Inicio de sesión sin token CSRF devuelve 403', async () => {
  assert.equal((await anonimo('/api/login', { method: 'POST' }, false)).status, 403);
});
await caso('Campos de ingreso vacíos devuelven 400', async () => {
  assert.equal((await login(anonimo, '', '')).status, 400);
});
await caso('Credenciales erróneas devuelven 401', async () => {
  assert.equal((await login(anonimo, medico, 'Incorrecta-123')).status, 401);
  assert.equal((await login(anonimo, medico, 'x'.repeat(100))).status, 401);
  assert.equal((await anonimo('/api/sesion')).status, 401);
});
await caso('Registro valida datos y evita usuarios duplicados', async () => {
  assert.equal((await registrar(paciente, { ...datos, clave: 'corta' })).status, 400);
  assert.equal((await registrar(paciente, { ...datos, rol: 'MEDICO' })).status, 201);
  assert.equal((await registrar(paciente, datos)).status, 409);
});
await caso('Paciente autenticado conserva su rol y recibe 403 en el área médica', async () => {
  assert.equal((await login(paciente, datos.usuario.toUpperCase(), datos.clave)).status, 204);
  assert.equal((await (await paciente('/api/sesion')).json()).rol, 'PACIENTE');
  assert.equal((await paciente('/api/medico')).status, 403);
});
await caso('Médico con credenciales válidas accede al área médica', async () => {
  assert.equal((await login(profesional, medico, claveMedico)).status, 204);
  assert.equal((await (await profesional('/api/sesion')).json()).rol, 'MEDICO');
  assert.equal((await profesional('/api/medico')).status, 200);
});
await caso('Cerrar sesión revoca el acceso al área médica', async () => {
  assert.equal((await profesional('/api/salir', { method: 'POST' })).status, 204);
  assert.equal((await profesional('/api/medico')).status, 401);
});