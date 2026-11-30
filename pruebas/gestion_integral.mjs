import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base = process.env.RAPIDOC_TEST_URL || 'http://localhost:8080';
const admin = process.env.RAPIDOC_ADMIN_USUARIO;
const claveAdmin = process.env.RAPIDOC_ADMIN_CLAVE;
const medico = process.env.RAPIDOC_MEDICO_USUARIO;
const claveMedico = process.env.RAPIDOC_MEDICO_CLAVE;
if (!admin || !claveAdmin || !medico || !claveMedico) {
  throw new Error('Define las credenciales de administrador y médico de pruebas.');
}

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
const postJson = (cli, ruta, datos) => cli(ruta, {
  method: 'POST', body: JSON.stringify(datos), headers: { 'Content-Type': 'application/json' }
});
const putJson = (cli, ruta, datos) => cli(ruta, {
  method: 'PUT', body: JSON.stringify(datos), headers: { 'Content-Type': 'application/json' }
});
const patchJson = (cli, ruta, datos) => cli(ruta, {
  method: 'PATCH', body: JSON.stringify(datos), headers: { 'Content-Type': 'application/json' }
});

async function caso(titulo, prueba) {
  await prueba();
  console.log('OK ' + titulo);
}

const anonimo = cliente();
const paciente = cliente();
const administrador = cliente();
const profesional = cliente();
const asistente = cliente();

const sufijo = randomUUID().slice(0, 8);
const datosPac = {
  usuario: 'pac-' + sufijo,
  nombre: 'Paciente Integral',
  clave: 'Paciente-Prueba-123'
};
const nuevaClavePac = 'Paciente-Nueva-456!';

await caso('GET /api/inicio/resumen devuelve 401 sin sesión y métricas por rol', async () => {
  assert.equal((await anonimo('/api/inicio/resumen')).status, 401);

  assert.equal((await registrar(paciente, datosPac)).status, 201);
  assert.equal((await login(paciente, datosPac.usuario, datosPac.clave)).status, 204);
  const resPac = await paciente('/api/inicio/resumen');
  assert.equal(resPac.status, 200);
  const dataPac = await resPac.json();
  assert.equal(dataPac.rol, 'PACIENTE');
  assert.equal(typeof dataPac.pendientesPago, 'number');

  assert.equal((await login(profesional, medico, claveMedico)).status, 204);
  const resMed = await profesional('/api/inicio/resumen');
  assert.equal(resMed.status, 200);
  assert.equal((await resMed.json()).rol, 'MEDICO');

  assert.equal((await login(administrador, admin, claveAdmin)).status, 204);
  const resAdm = await administrador('/api/inicio/resumen');
  assert.equal(resAdm.status, 200);
  const dataAdm = await resAdm.json();
  assert.equal(dataAdm.rol, 'ADMINISTRADOR');
  assert.ok(dataAdm.totalUsuarios >= 1);
});

let nuevoMedicoId;

await caso('Administrador crea especialidad, vincula médico y actualiza tarifa/consultorio', async () => {
  const resEsp = await postJson(administrador, '/api/admin/especialidades', {
    nombre: 'Neurología-' + sufijo,
    descripcion: 'Especialidad neurológica'
  });
  assert.equal(resEsp.status, 201);
  const esp = await resEsp.json();

  const usrMed = 'med-' + sufijo;
  const resUsr = await postJson(administrador, '/api/admin/usuarios', {
    usuario: usrMed,
    nombre: 'Dr. Prueba Integral',
    clave: 'Medico-Prueba-123',
    rol: 'MEDICO'
  });
  assert.equal(resUsr.status, 201);

  const resVinc = await postJson(administrador, '/api/admin/medicos', {
    usuario: usrMed,
    especialidadId: esp.id,
    cmp: 'CMP-' + sufijo,
    consultorio: '301-A',
    tarifa: 120.00
  });
  assert.equal(resVinc.status, 201);
  const med = await resVinc.json();
  nuevoMedicoId = med.id;

  const resList = await administrador('/api/admin/medicos');
  assert.equal(resList.status, 200);
  const lista = await resList.json();
  assert.ok(lista.some((m) => m.id === nuevoMedicoId));

  const resUpd = await putJson(administrador, `/api/admin/medicos/${nuevoMedicoId}`, {
    especialidadId: esp.id,
    consultorio: '305-B',
    tarifa: 150.00
  });
  assert.equal(resUpd.status, 200);
  assert.equal((await resUpd.json()).consultorio, '305-B');
});

await caso('Recepción lista citas de hoy y confirma llegada con cobro en ventanilla', async () => {
  const usrAsis = 'asis-' + sufijo;
  assert.equal((await postJson(administrador, '/api/admin/usuarios', {
    usuario: usrAsis,
    nombre: 'Asistente Ventanilla',
    clave: 'Asistente-Prueba-123',
    rol: 'ASISTENTE'
  })).status, 201);
  assert.equal((await login(asistente, usrAsis, 'Asistente-Prueba-123')).status, 204);

  const hoy = new Date().toISOString().slice(0, 10);
  const resCita = await postJson(paciente, '/api/citas', {
    medicoId: nuevoMedicoId,
    fecha: hoy,
    hora: '17:30',
    motivo: 'Llegada presencial en ventanilla',
    urgencia: false
  });
  assert.equal(resCita.status, 201);
  const citaId = (await resCita.json()).id;

  const resRec = await asistente(`/api/recepcion/citas?fecha=${hoy}`);
  assert.equal(resRec.status, 200);
  const lista = await resRec.json();
  assert.ok(lista.some((c) => c.id === citaId));

  const resConf = await patchJson(asistente, `/api/recepcion/citas/${citaId}/confirmar`, {
    registrarPago: true,
    metodoPago: 'YAPE_PLIN',
    referencia: 'VENT-01'
  });
  assert.equal(resConf.status, 200);
  const conf = await resConf.json();
  assert.equal(conf.estado, 'CONFIRMADA');
  assert.equal(conf.estadoPago, 'PAGADO');
});

await caso('Perfil consulta datos y cambia contraseña validando clave actual', async () => {
  const resPerfil = await paciente('/api/perfil');
  assert.equal(resPerfil.status, 200);
  assert.equal((await resPerfil.json()).usuario, datosPac.usuario);

  assert.equal((await patchJson(paciente, '/api/perfil/clave', {
    claveActual: 'Clave-Incorrecta-999',
    claveNueva: nuevaClavePac
  })).status, 400);

  assert.equal((await patchJson(paciente, '/api/perfil/clave', {
    claveActual: datosPac.clave,
    claveNueva: nuevaClavePac
  })).status, 200);

  const reLogin = cliente();
  assert.equal((await login(reLogin, datosPac.usuario, nuevaClavePac)).status, 204);
});
