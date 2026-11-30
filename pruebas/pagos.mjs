import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base = process.env.RAPIDOC_TEST_URL || 'http://localhost:8080';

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
const otroPaciente = cliente();

const datosPac = {
  usuario: 'pago-' + randomUUID().slice(0, 10),
  nombre: 'Paciente Pagos',
  clave: 'Paciente-Prueba-123'
};
const datosOtro = {
  usuario: 'otro-' + randomUUID().slice(0, 10),
  nombre: 'Otro Paciente',
  clave: 'Paciente-Prueba-123'
};

let citaId;
let pagoId;

await caso('Sin sesión, los endpoints de pagos devuelven 401', async () => {
  assert.equal((await anonimo('/api/pagos/pendientes')).status, 401);
  assert.equal((await anonimo('/api/pagos/historial')).status, 401);
});

await caso('Paciente lista su cita pendiente de pago', async () => {
  assert.equal((await registrar(paciente, datosPac)).status, 201);
  assert.equal((await login(paciente, datosPac.usuario, datosPac.clave)).status, 204);

  const resMed = await paciente('/api/medicos?q=054321');
  assert.equal(resMed.status, 200);
  const medicos = await resMed.json();
  assert.ok(medicos.length >= 1);

  const resCita = await postJson(paciente, '/api/citas', {
    medicoId: medicos[0].id,
    fecha: '2026-12-14',
    hora: '11:00',
    motivo: 'Consulta de control para pago',
    urgencia: false
  });
  assert.equal(resCita.status, 201);
  citaId = (await resCita.json()).id;

  const resPend = await paciente('/api/pagos/pendientes');
  assert.equal(resPend.status, 200);
  const pendientes = await resPend.json();
  assert.ok(pendientes.some((p) => p.citaId === citaId));
});

await caso('Pago exitoso registra comprobante y actualiza cita', async () => {
  const resPago = await postJson(paciente, '/api/pagos', {
    citaId,
    metodoPago: 'YAPE_PLIN',
    referencia: '998877'
  });
  assert.equal(resPago.status, 201);
  const pago = await resPago.json();
  assert.equal(pago.citaId, citaId);
  assert.equal(pago.estado, 'PAGADO');
  assert.match(pago.codigoOperacion, /^OP-\d{8}-[A-Z0-9]+$/);
  pagoId = pago.id;

  const resPend = await paciente('/api/pagos/pendientes');
  const pendientes = await resPend.json();
  assert.equal(pendientes.some((p) => p.citaId === citaId), false);

  const resHist = await paciente('/api/pagos/historial');
  assert.equal(resHist.status, 200);
  const historial = await resHist.json();
  assert.ok(historial.some((p) => p.id === pagoId));
});

await caso('Doble pago de la misma cita devuelve HTTP 409 Conflict (SC-001)', async () => {
  const resDuplicado = await postJson(paciente, '/api/pagos', {
    citaId,
    metodoPago: 'TARJETA',
    referencia: '4242'
  });
  assert.equal(resDuplicado.status, 409);
});

await caso('Consulta de comprobante valida permisos del solicitante', async () => {
  const resProp = await paciente(`/api/pagos/${pagoId}/comprobante`);
  assert.equal(resProp.status, 200);
  const comp = await resProp.json();
  assert.equal(comp.id, pagoId);
  assert.equal(comp.citaId, citaId);

  assert.equal((await registrar(otroPaciente, datosOtro)).status, 201);
  assert.equal((await login(otroPaciente, datosOtro.usuario, datosOtro.clave)).status, 204);
  assert.equal((await otroPaciente(`/api/pagos/${pagoId}/comprobante`)).status, 403);
});
