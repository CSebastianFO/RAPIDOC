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
const patchJson = (cli, ruta, datos) => cli(ruta, {
  method: 'PATCH', body: JSON.stringify(datos), headers: { 'Content-Type': 'application/json' }
});

async function caso(titulo, prueba) {
  await prueba();
  console.log('OK ' + titulo);
}

const anonimo = cliente();
const paciente1 = cliente();
const paciente2 = cliente();
const profesional = cliente();

const datos1 = {
  usuario: 'pac1-' + randomUUID().slice(0, 10),
  nombre: 'Paciente Uno',
  clave: 'Paciente-Prueba-123'
};
const datos2 = {
  usuario: 'pac2-' + randomUUID().slice(0, 10),
  nombre: 'Paciente Dos',
  clave: 'Paciente-Prueba-123'
};

let medicoId;
let citaId;
const fechaLunes = '2026-12-07';

await caso('Sin sesión, los endpoints de citas y médicos devuelven 401', async () => {
  assert.equal((await anonimo('/api/especialidades')).status, 401);
  assert.equal((await anonimo('/api/medicos')).status, 401);
  assert.equal((await anonimo('/api/citas/mias')).status, 401);
  assert.equal((await anonimo('/api/citas/agenda')).status, 401);
});

await caso('Paciente consulta especialidades y médicos con horarios (HU-11)', async () => {
  assert.equal((await registrar(paciente1, datos1)).status, 201);
  assert.equal((await login(paciente1, datos1.usuario, datos1.clave)).status, 204);

  const resEsp = await paciente1('/api/especialidades');
  assert.equal(resEsp.status, 200);
  const especialidades = await resEsp.json();
  assert.ok(especialidades.length >= 4);

  const resMed = await paciente1('/api/medicos?q=medicina');
  assert.equal(resMed.status, 200);
  const medicos = await resMed.json();
  assert.ok(medicos.length >= 1);
  assert.ok(medicos[0].horarios.length > 0);
  medicoId = medicos[0].id;
});

await caso('Paciente reserva cita y se evita cruce de horario (HU-12 y SC-003)', async () => {
  const resCita = await postJson(paciente1, '/api/citas', {
    medicoId,
    fecha: fechaLunes,
    hora: '09:00',
    motivo: 'Control de fiebre alta',
    urgencia: 'URGENTE'
  });
  assert.equal(resCita.status, 201);
  const creada = await resCita.json();
  assert.equal(creada.estado, 'PROGRAMADA');
  assert.equal(creada.urgencia, 'URGENTE');
  citaId = creada.id;

  const resMias = await paciente1('/api/citas/mias');
  assert.equal(resMias.status, 200);
  const mias = await resMias.json();
  assert.ok(mias.some((c) => c.id === citaId));

  assert.equal((await registrar(paciente2, datos2)).status, 201);
  assert.equal((await login(paciente2, datos2.usuario, datos2.clave)).status, 204);
  const resCruce = await postJson(paciente2, '/api/citas', {
    medicoId,
    fecha: fechaLunes,
    hora: '09:00',
    motivo: 'Consulta general',
    urgencia: 'NORMAL'
  });
  assert.equal(resCruce.status, 409);
});

await caso('Paciente no puede acceder a la agenda médica', async () => {
  assert.equal((await paciente1('/api/citas/agenda')).status, 403);
  assert.equal((await patchJson(paciente1, `/api/citas/${citaId}/estado`, { estado: 'CONFIRMADA' })).status, 403);
});

await caso('Médico visualiza su agenda y actualiza el estado de la cita (HU-05)', async () => {
  assert.equal((await login(profesional, medico, claveMedico)).status, 204);

  const resAgenda = await profesional('/api/citas/agenda');
  assert.equal(resAgenda.status, 200);
  const agenda = await resAgenda.json();
  assert.ok(agenda.some((c) => c.id === citaId && c.urgencia === 'URGENTE'));

  const resConfirmar = await patchJson(profesional, `/api/citas/${citaId}/estado`, { estado: 'CONFIRMADA' });
  assert.equal(resConfirmar.status, 200);
  assert.equal((await resConfirmar.json()).estado, 'CONFIRMADA');

  const resAtender = await patchJson(profesional, `/api/citas/${citaId}/estado`, { estado: 'ATENDIDA' });
  assert.equal(resAtender.status, 200);
  assert.equal((await resAtender.json()).estado, 'ATENDIDA');

  const resMias = await paciente1('/api/citas/mias');
  const mias = await resMias.json();
  const citaActualizada = mias.find((c) => c.id === citaId);
  assert.equal(citaActualizada.estado, 'ATENDIDA');
});
