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
const postJson = (cli, ruta, datos) => cli(ruta, {
  method: 'POST', body: JSON.stringify(datos), headers: { 'Content-Type': 'application/json' }
});

async function caso(titulo, prueba) {
  await prueba();
  console.log('OK ' + titulo);
}

const anonimo = cliente();
const paciente = cliente();
const administrador = cliente();

const datosPac = {
  usuario: 'rep-' + randomUUID().slice(0, 10),
  nombre: 'Paciente Reportes',
  clave: 'Paciente-Prueba-123'
};

await caso('Sin sesión, los endpoints de reportes devuelven 401', async () => {
  assert.equal((await anonimo('/api/reportes/resumen')).status, 401);
  assert.equal((await anonimo('/api/reportes/exportar.csv')).status, 401);
});

await caso('Paciente recibe 403 al intentar consultar reportes', async () => {
  assert.equal((await registrar(paciente, datosPac)).status, 201);
  assert.equal((await login(paciente, datosPac.usuario, datosPac.clave)).status, 204);
  assert.equal((await paciente('/api/reportes/resumen')).status, 403);
  assert.equal((await paciente('/api/reportes/exportar.csv')).status, 403);
});

await caso('Administrador consulta indicadores reflejando citas y pagos de la sesión (HU-09 y HU-10)', async () => {
  const resMed = await paciente('/api/medicos?q=054321');
  const medicos = await resMed.json();
  assert.ok(medicos.length >= 1);

  const resCita = await postJson(paciente, '/api/citas', {
    medicoId: medicos[0].id,
    fecha: '2026-12-16',
    hora: '16:00',
    motivo: 'Chequeo para reporte',
    urgencia: true
  });
  assert.equal(resCita.status, 201);
  const citaId = (await resCita.json()).id;

  const resPago = await postJson(paciente, '/api/pagos', {
    citaId,
    metodoPago: 'TARJETA',
    referencia: '1111'
  });
  assert.equal(resPago.status, 201);

  assert.equal((await login(administrador, admin, claveAdmin)).status, 204);
  const resResumen = await administrador('/api/reportes/resumen');
  assert.equal(resResumen.status, 200);
  const resumen = await resResumen.json();
  assert.ok(resumen.citas.total >= 1);
  assert.ok(resumen.citas.urgencias >= 1);
  assert.ok(Number(resumen.finanzas.recaudacionTotal) >= 80);
  assert.ok(Number(resumen.finanzas.porMetodo.TARJETA) >= 80);
  assert.ok(Array.isArray(resumen.rendimientoMedicos));
});

await caso('Descarga válida de CSV desde /api/reportes/exportar.csv', async () => {
  const resCsv = await administrador('/api/reportes/exportar.csv');
  assert.equal(resCsv.status, 200);
  const contentType = resCsv.headers.get('content-type') || '';
  assert.match(contentType, /text\/csv/i);
  const texto = await resCsv.text();
  assert.match(texto, /cita_id,fecha,hora,paciente_usuario/);
  assert.match(texto, /TARJETA/);
});
