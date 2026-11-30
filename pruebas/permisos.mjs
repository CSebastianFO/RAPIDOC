import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base = process.env.RAPIDOC_TEST_URL || 'http://localhost:8080';
const admin = process.env.RAPIDOC_ADMIN_USUARIO;
const claveAdmin = process.env.RAPIDOC_ADMIN_CLAVE;
if (!admin || !claveAdmin) throw new Error('Define las credenciales del administrador de pruebas.');

function cliente() {
  let cookie = '';
  return async function solicitar(ruta, opciones = {}, usaCsrf = true) {
    const headers = new Headers(opciones.headers);
    if (opciones.method && opciones.method !== 'GET' && opciones.method !== 'HEAD' && usaCsrf) {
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

const login = (cli, usuario, clave) => cli('/api/login', {
  method: 'POST', body: new URLSearchParams({ usuario, clave })
});
const registrar = (cli, datos) => cli('/api/registro', {
  method: 'POST', body: JSON.stringify(datos), headers: { 'Content-Type': 'application/json' }
});
const putJson = (cli, ruta, datos) => cli(ruta, {
  method: 'PUT', body: JSON.stringify(datos), headers: { 'Content-Type': 'application/json' }
});

async function caso(titulo, prueba) {
  await prueba();
  console.log('OK ' + titulo);
}

const anonimo = cliente();
const paciente = cliente();
const administrador = cliente();
const datosPaciente = {
  usuario: 'paciente-' + randomUUID().slice(0, 12),
  nombre: 'Paciente permisos',
  clave: 'Paciente-Prueba-123'
};

await caso('Sin sesión, los endpoints de módulos y administración devuelven 401', async () => {
  assert.equal((await anonimo('/api/modulos/INICIO/estado')).status, 401);
  assert.equal((await anonimo('/api/admin/usuarios')).status, 401);
  assert.equal((await anonimo('/api/admin/permisos')).status, 401);
});

await caso('Paciente autenticado recibe 403 en administración y en módulos no asignados', async () => {
  assert.equal((await registrar(paciente, datosPaciente)).status, 201);
  assert.equal((await login(paciente, datosPaciente.usuario, datosPaciente.clave)).status, 204);
  assert.equal((await paciente('/api/admin/usuarios')).status, 403);
  assert.equal((await paciente('/api/admin/permisos')).status, 403);
  assert.equal((await putJson(paciente, '/api/admin/permisos', { rol: 'PACIENTE', modulos: ['INICIO'] })).status, 403);
  assert.equal((await paciente('/api/modulos/USUARIOS/estado')).status, 403);
  assert.equal((await paciente('/api/modulos/AGENDA/estado')).status, 403);
});

await caso('Administrador accede al panel y a su módulo protegido', async () => {
  assert.equal((await login(administrador, admin, claveAdmin)).status, 204);
  assert.equal((await (await administrador('/api/sesion')).json()).rol, 'ADMINISTRADOR');
  assert.equal((await administrador('/api/admin/usuarios')).status, 200);
  const resModulo = await administrador('/api/modulos/USUARIOS/estado');
  assert.equal(resModulo.status, 200);
  const cuerpo = await resModulo.json();
  assert.equal(cuerpo.codigo, 'USUARIOS');
  assert.equal(cuerpo.habilitado, true);
  assert.equal(cuerpo.estado, 'PLACEHOLDER');
});

await caso('Encendido y apagado dinámico de un módulo por el administrador', async () => {
  const resMatriz = await administrador('/api/admin/permisos');
  assert.equal(resMatriz.status, 200);
  const { matriz } = await resMatriz.json();
  const originalesPaciente = matriz.PACIENTE;
  assert.ok(Array.isArray(originalesPaciente));

  const conAgenda = Array.from(new Set([...originalesPaciente, 'AGENDA']));
  const resEncender = await putJson(administrador, '/api/admin/permisos', {
    rol: 'PACIENTE',
    modulos: conAgenda
  });
  assert.equal(resEncender.status, 200);

  const resPacienteOn = await paciente('/api/modulos/AGENDA/estado');
  assert.equal(resPacienteOn.status, 200);
  const dataOn = await resPacienteOn.json();
  assert.equal(dataOn.codigo, 'AGENDA');
  assert.equal(dataOn.habilitado, true);
  assert.equal(dataOn.estado, 'PLACEHOLDER');

  const sinAgenda = originalesPaciente.filter((m) => m !== 'AGENDA');
  const resApagar = await putJson(administrador, '/api/admin/permisos', {
    rol: 'PACIENTE',
    modulos: sinAgenda
  });
  assert.equal(resApagar.status, 200);

  assert.equal((await paciente('/api/modulos/AGENDA/estado')).status, 403);
});

await caso('USUARIOS permanece exclusivo de ADMINISTRADOR', async () => {
  const resMatriz = await administrador('/api/admin/permisos');
  assert.equal(resMatriz.status, 200);
  const { matriz } = await resMatriz.json();

  const resPaciente = await putJson(administrador, '/api/admin/permisos', {
    rol: 'PACIENTE',
    modulos: [...matriz.PACIENTE, 'USUARIOS']
  });
  assert.equal(resPaciente.status, 200);
  const bodyPaciente = await resPaciente.json();
  assert.equal(bodyPaciente.modulos.includes('USUARIOS'), false);
  assert.equal((await paciente('/api/modulos/USUARIOS/estado')).status, 403);

  const resAdmin = await putJson(administrador, '/api/admin/permisos', {
    rol: 'ADMINISTRADOR',
    modulos: matriz.ADMINISTRADOR.filter((m) => m !== 'USUARIOS')
  });
  assert.equal(resAdmin.status, 200);
  const bodyAdmin = await resAdmin.json();
  assert.equal(bodyAdmin.modulos.includes('USUARIOS'), true);
});
