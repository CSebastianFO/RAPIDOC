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
const paciente = cliente();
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
let citaNormalId;
let citaUrgenteId;
const fechaFutura = '2026-12-07';

await caso('Sin sesión, los endpoints de citas y médicos devuelven 401', async () => {
  assert.equal((await anonimo('/api/especialidades')).status, 401);
  assert.equal((await anonimo('/api/medicos')).status, 401);
  assert.equal((await anonimo('/api/citas/mias')).status, 401);
  assert.equal((await anonimo('/api/citas/agenda')).status, 401);
});

await caso('Registro de paciente y consulta de /api/especialidades y /api/medicos', async () => {
  assert.equal((await registrar(paciente, datos1)).status, 201);
  assert.equal((await login(paciente, datos1.usuario, datos1.clave)).status, 204);

  const resEsp = await paciente('/api/especialidades');
  assert.equal(resEsp.status, 200);
  const especialidades = await resEsp.json();
  assert.ok(especialidades.length >= 4);

  for (const nombreEsp of ['Medicina General', 'Cardiología', 'Pediatría', 'Dermatología']) {
    const esp = especialidades.find((e) => e.nombre === nombreEsp);
    assert.ok(esp, `Falta especialidad ${nombreEsp}`);

    const resPorId = await paciente(`/api/medicos?especialidadId=${esp.id}&fecha=${fechaFutura}`);
    assert.equal(resPorId.status, 200);
    const medPorId = await resPorId.json();
    assert.equal(medPorId.length, 3, `Se esperaban 3 médicos en ${nombreEsp}`);
    assert.ok(medPorId.every((m) => m.especialidadId === esp.id && m.especialidad === nombreEsp));

    const resPorNombre = await paciente(`/api/medicos?especialidad=${encodeURIComponent(nombreEsp)}&fecha=${fechaFutura}`);
    assert.equal(resPorNombre.status, 200);
    const medPorNombre = await resPorNombre.json();
    assert.equal(medPorNombre.length, 3);
    assert.ok(medPorNombre.every((m) => m.especialidad === nombreEsp));
  }

  const resMed = await paciente(`/api/medicos?q=054321&fecha=${fechaFutura}`);
  assert.equal(resMed.status, 200);
  const medicos = await resMed.json();
  assert.ok(medicos.length >= 1);
  assert.equal(medicos[0].cmp, '054321');
  assert.ok(medicos[0].horarios.some((h) => h.hora === '09:00' && h.disponible));
  medicoId = medicos[0].id;
});

await caso('Reserva exitosa de cita normal y cita con urgencia: true', async () => {
  const resNormal = await postJson(paciente, '/api/citas', {
    medicoId,
    fecha: fechaFutura,
    hora: '09:00',
    motivo: 'Chequeo preventivo anual',
    urgencia: false
  });
  assert.equal(resNormal.status, 201);
  const normal = await resNormal.json();
  assert.equal(normal.estado, 'PENDIENTE');
  assert.equal(normal.urgencia, false);
  citaNormalId = normal.id;

  const resUrgente = await postJson(paciente, '/api/citas', {
    medicoId,
    fecha: fechaFutura,
    hora: '10:30',
    motivo: 'Dolor torácico agudo',
    urgencia: true
  });
  assert.equal(resUrgente.status, 201);
  const urgente = await resUrgente.json();
  assert.equal(urgente.estado, 'PENDIENTE');
  assert.equal(urgente.urgencia, true);
  citaUrgenteId = urgente.id;

  const resMias = await paciente('/api/citas/mias');
  assert.equal(resMias.status, 200);
  const mias = await resMias.json();
  assert.equal(mias.length, 2);
});

await caso('Rechazo con HTTP 409 al reservar mismo médico, fecha y hora duplicados', async () => {
  assert.equal((await registrar(paciente2, datos2)).status, 201);
  assert.equal((await login(paciente2, datos2.usuario, datos2.clave)).status, 204);

  const resDuplicada = await postJson(paciente2, '/api/citas', {
    medicoId,
    fecha: fechaFutura,
    hora: '09:00',
    motivo: 'Consulta general',
    urgencia: false
  });
  assert.equal(resDuplicada.status, 409);
});

await caso('Agenda médica prioriza cita urgente primero (SC-003) y actualiza a ATENDIDA', async () => {
  assert.equal((await login(profesional, medico, claveMedico)).status, 204);

  const resAgenda = await profesional(`/api/citas/agenda?fecha=${fechaFutura}`);
  assert.equal(resAgenda.status, 200);
  const agenda = await resAgenda.json();
  assert.ok(agenda.length >= 2);
  assert.equal(agenda[0].id, citaUrgenteId);
  assert.equal(agenda[0].urgencia, true);

  const resAtender = await patchJson(profesional, `/api/citas/${citaUrgenteId}/estado`, { estado: 'ATENDIDA' });
  assert.equal(resAtender.status, 200);
  assert.equal((await resAtender.json()).estado, 'ATENDIDA');

  const resCancelar = await paciente(`/api/citas/${citaNormalId}/cancelar`, { method: 'PATCH' });
  assert.equal(resCancelar.status, 200);
  assert.equal((await resCancelar.json()).estado, 'CANCELADA');
});

await caso('Tras cancelar una cita, otro paciente puede volver a reservar el mismo bloque horario', async () => {
  const resReReserva = await postJson(paciente2, '/api/citas', {
    medicoId,
    fecha: fechaFutura,
    hora: '09:00',
    motivo: 'Re-reserva en horario liberado',
    urgencia: false
  });
  assert.equal(resReReserva.status, 201);
  const creada = await resReReserva.json();
  assert.equal(creada.estado, 'PENDIENTE');
  assert.equal(creada.hora, '09:00');
});
