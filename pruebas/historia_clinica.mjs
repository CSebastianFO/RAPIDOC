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

async function caso(titulo, prueba) {
  await prueba();
  console.log('OK ' + titulo);
}

const anonimo = cliente();
const paciente = cliente();
const profesional = cliente();

const datosPac = {
  usuario: 'hc-' + randomUUID().slice(0, 10),
  nombre: 'Paciente Historia',
  clave: 'Paciente-Prueba-123'
};

let citaId;

await caso('Sin sesión, los endpoints de historia clínica devuelven 401', async () => {
  assert.equal((await anonimo('/api/historia-clinica/mia')).status, 401);
  assert.equal((await postJson(anonimo, '/api/historia-clinica', {})).status, 401);
});

await caso('Paciente reserva cita para atención clínica', async () => {
  assert.equal((await registrar(paciente, datosPac)).status, 201);
  assert.equal((await login(paciente, datosPac.usuario, datosPac.clave)).status, 204);

  const resMed = await paciente('/api/medicos?q=054321');
  assert.equal(resMed.status, 200);
  const medicos = await resMed.json();
  assert.ok(medicos.length >= 1);

  const resCita = await postJson(paciente, '/api/citas', {
    medicoId: medicos[0].id,
    fecha: '2026-12-15',
    hora: '15:00',
    motivo: 'Dolor de garganta y fiebre',
    urgencia: false
  });
  assert.equal(resCita.status, 201);
  citaId = (await resCita.json()).id;
});

await caso('Médico registra diagnóstico y receta y la cita cambia a ATENDIDA (HU-06)', async () => {
  assert.equal((await login(profesional, medico, claveMedico)).status, 204);

  const resReg = await postJson(profesional, '/api/historia-clinica', {
    citaId,
    diagnostico: 'Faringitis aguda viral',
    tratamiento: 'Hidratación y reposo 48 horas',
    receta: 'Paracetamol 500mg cada 8 horas por 3 días',
    observaciones: 'Control si persiste fiebre'
  });
  assert.equal(resReg.status, 201);
  const atencion = await resReg.json();
  assert.equal(atencion.estadoCita, 'ATENDIDA');
  assert.equal(atencion.diagnostico, 'Faringitis aguda viral');

  const resMias = await paciente('/api/citas/mias');
  const mias = await resMias.json();
  const cita = mias.find((c) => c.id === citaId);
  assert.equal(cita.estado, 'ATENDIDA');
});

await caso('Registro duplicado en la misma cita devuelve HTTP 409 Conflict', async () => {
  const resDup = await postJson(profesional, '/api/historia-clinica', {
    citaId,
    diagnostico: 'Duplicado',
    tratamiento: 'Duplicado'
  });
  assert.equal(resDup.status, 409);
});

await caso('Paciente y médico consultan el historial clínico (HU-07)', async () => {
  const resMia = await paciente('/api/historia-clinica/mia');
  assert.equal(resMia.status, 200);
  const mia = await resMia.json();
  assert.ok(mia.some((a) => a.citaId === citaId && a.receta.includes('Paracetamol')));

  const resPac = await profesional(`/api/historia-clinica/paciente/${datosPac.usuario}`);
  assert.equal(resPac.status, 200);
  const histPac = await resPac.json();
  assert.ok(histPac.some((a) => a.citaId === citaId));
});
