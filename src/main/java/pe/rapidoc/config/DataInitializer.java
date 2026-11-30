package pe.rapidoc.config;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import pe.rapidoc.auth.CuentaRepository;
import pe.rapidoc.citas.CitaRepository;
import pe.rapidoc.citas.CitaRepository.TurnoHorario;
import pe.rapidoc.modulos.ModuloRepository;

@Component
public class DataInitializer implements ApplicationRunner {
    private record DefinicionModulo(String codigo, String nombre, String icono, int orden, boolean soloAdmin) {}
    private record DefinicionEspecialidad(String nombre, String descripcion) {}
    private record DefinicionMedico(
        String usuario,
        String nombre,
        String especialidad,
        String cmp,
        String consultorio,
        BigDecimal tarifa,
        List<TurnoHorario> turnos
    ) {}
    private record DefinicionPaciente(String usuario, String nombre) {}

    private static final List<DefinicionModulo> MODULOS_INICIALES = List.of(
        new DefinicionModulo("INICIO", "Inicio", "home", 1, false),
        new DefinicionModulo("BUSCAR_MEDICOS", "Buscar médicos", "search", 2, false),
        new DefinicionModulo("MIS_CITAS", "Mis citas", "calendar", 3, false),
        new DefinicionModulo("PAGOS", "Pagos", "credit-card", 4, false),
        new DefinicionModulo("MIS_DATOS", "Mis datos", "user", 5, false),
        new DefinicionModulo("AGENDA", "Agenda", "calendar-check", 6, false),
        new DefinicionModulo("PACIENTES", "Pacientes", "users", 7, false),
        new DefinicionModulo("HISTORIAL", "Historial clínico", "file-text", 8, false),
        new DefinicionModulo("INFORMES", "Informes", "clipboard", 9, false),
        new DefinicionModulo("INTERCONSULTAS", "Interconsultas", "share-2", 10, false),
        new DefinicionModulo("REPROGRAMACION", "Reprogramación masiva", "refresh-cw", 11, false),
        new DefinicionModulo("USUARIOS", "Usuarios", "shield", 12, true),
        new DefinicionModulo("REPORTES", "Reportes", "clipboard", 13, false),
        new DefinicionModulo("MEDICOS", "Médicos y especialidades", "users", 14, false),
        new DefinicionModulo("RECEPCION", "Recepción", "calendar-check", 15, false)
    );

    private static final Map<String, Set<String>> PERMISOS_INICIALES = Map.of(
        "PACIENTE", Set.of("INICIO", "BUSCAR_MEDICOS", "MIS_CITAS", "PAGOS", "MIS_DATOS"),
        "MEDICO", Set.of("INICIO", "AGENDA", "PACIENTES", "HISTORIAL", "INFORMES", "INTERCONSULTAS", "MIS_DATOS"),
        "ASISTENTE", Set.of("INICIO", "RECEPCION", "AGENDA", "PACIENTES", "REPROGRAMACION", "MIS_DATOS"),
        "ADMINISTRADOR", Set.of("INICIO", "PAGOS", "RECEPCION", "MEDICOS", "REPROGRAMACION", "MIS_DATOS", "USUARIOS", "REPORTES")
    );

    private static final List<DefinicionEspecialidad> ESPECIALIDADES_INICIALES = List.of(
        new DefinicionEspecialidad("Medicina General", "Atención médica integral y preventiva"),
        new DefinicionEspecialidad("Cardiología", "Diagnóstico y tratamiento cardiovascular"),
        new DefinicionEspecialidad("Pediatría", "Atención médica infantil y del adolescente"),
        new DefinicionEspecialidad("Dermatología", "Cuidado clínico de la piel")
    );

    private static final List<TurnoHorario> TURNO_A = List.of(
        new TurnoHorario("08:00", "12:00"),
        new TurnoHorario("13:00", "17:00")
    );
    private static final List<TurnoHorario> TURNO_B = List.of(
        new TurnoHorario("09:00", "13:00"),
        new TurnoHorario("15:00", "19:00")
    );
    private static final List<TurnoHorario> TURNO_C = List.of(
        new TurnoHorario("07:30", "11:30"),
        new TurnoHorario("14:00", "18:00")
    );

    private static final List<DefinicionMedico> MEDICOS_PADRON = List.of(
        new DefinicionMedico("vmendozap", "Valeria Mendoza Paredes", "Medicina General", "054321", "101-A", new BigDecimal("80.00"), TURNO_A),
        new DefinicionMedico("cparedesq", "Carlos Paredes Quispe", "Medicina General", "054322", "102-A", new BigDecimal("85.00"), TURNO_B),
        new DefinicionMedico("lfernandezr", "Lucía Fernández Rojas", "Medicina General", "054323", "103-A", new BigDecimal("80.00"), TURNO_C),

        new DefinicionMedico("msalazarv", "Mateo Salazar Vega", "Cardiología", "054324", "201-B", new BigDecimal("120.00"), TURNO_A),
        new DefinicionMedico("sherrerac", "Sofía Herrera Campos", "Cardiología", "054325", "202-B", new BigDecimal("130.00"), TURNO_B),
        new DefinicionMedico("dnavarrol", "Diego Navarro Luna", "Cardiología", "054326", "203-B", new BigDecimal("125.00"), TURNO_C),

        new DefinicionMedico("atorress", "Andrea Torres Silva", "Pediatría", "054327", "301-C", new BigDecimal("95.00"), TURNO_A),
        new DefinicionMedico("gmoralesd", "Gabriel Morales Díaz", "Pediatría", "054328", "302-C", new BigDecimal("90.00"), TURNO_B),
        new DefinicionMedico("ccastron", "Camila Castro Núñez", "Pediatría", "054329", "303-C", new BigDecimal("95.00"), TURNO_C),

        new DefinicionMedico("jdelgador", "Javier Delgado Ríos", "Dermatología", "054330", "401-D", new BigDecimal("110.00"), TURNO_A),
        new DefinicionMedico("promerop", "Paula Romero Peña", "Dermatología", "054331", "402-D", new BigDecimal("115.00"), TURNO_B),
        new DefinicionMedico("rchavezl", "Ricardo Chávez León", "Dermatología", "054332", "403-D", new BigDecimal("110.00"), TURNO_C)
    );

    private static final List<DefinicionPaciente> PACIENTES_PADRON = List.of(
        new DefinicionPaciente("cfloreso", "Carlo Sebastian Flores Ortiz"),
        new DefinicionPaciente("mlopezc", "María Fernanda López Cruz"),
        new DefinicionPaciente("lramirezs", "Luis Alberto Ramírez Soto"),
        new DefinicionPaciente("dbravoa", "Diego Alejandro Bravo Arellano")
    );

    private final CuentaRepository cuentas;
    private final ModuloRepository modulos;
    private final CitaRepository citas;
    private final PasswordEncoder encoder;
    private final String medicoClave;
    private final String adminUsuario;
    private final String adminClave;

    public DataInitializer(
            CuentaRepository cuentas,
            ModuloRepository modulos,
            CitaRepository citas,
            PasswordEncoder encoder,
            @Value("${rapidoc.medico.clave:Medico12345!}") String medicoClave,
            @Value("${rapidoc.admin.usuario:admin}") String adminUsuario,
            @Value("${rapidoc.admin.clave:Admin12345!}") String adminClave) {
        this.cuentas = cuentas;
        this.modulos = modulos;
        this.citas = citas;
        this.encoder = encoder;
        this.medicoClave = medicoClave;
        this.adminUsuario = adminUsuario;
        this.adminClave = adminClave;
    }

    @Override
    public void run(ApplicationArguments args) {
        cargarModulosYPermisos();

        for (DefinicionEspecialidad esp : ESPECIALIDADES_INICIALES) {
            citas.registrarEspecialidadSiNoExiste(esp.nombre(), esp.descripcion());
        }

        altaCuentaEspecial(adminUsuario, adminClave, "Administrador General", "ADMINISTRADOR",
            "RAPIDOC_ADMIN_USUARIO y RAPIDOC_ADMIN_CLAVE");

        for (DefinicionMedico med : MEDICOS_PADRON) {
            altaCuentaEspecial(med.usuario(), medicoClave, med.nombre(), "MEDICO", "RAPIDOC_MEDICO_CLAVE");
            citas.registrarMedicoSiNoExiste(
                med.usuario(),
                med.especialidad(),
                med.cmp(),
                med.consultorio(),
                med.tarifa(),
                med.turnos()
            );
        }

        for (DefinicionPaciente pac : PACIENTES_PADRON) {
            altaCuentaEspecial(pac.usuario(), "Paciente12345!", pac.nombre(), "PACIENTE", "PACIENTES_PADRON");
        }
    }

    private void altaCuentaEspecial(String entrada, String clave, String nombre, String rolEsperado, String origen) {
        String usuario = CuentaRepository.normalizar(entrada);
        if (!CuentaRepository.usuarioValido(usuario) || !CuentaRepository.claveValida(clave)) {
            throw new IllegalArgumentException("Revisa " + origen + ".");
        }
        try {
            cuentas.insertar(usuario, nombre, encoder.encode(clave), rolEsperado);
        } catch (DuplicateKeyException e) {
            cuentas.actualizarClaveYRol(usuario, encoder.encode(clave), rolEsperado);
        }
    }

    private void cargarModulosYPermisos() {
        for (DefinicionModulo modulo : MODULOS_INICIALES) {
            modulos.registrarModuloSiNoExiste(
                modulo.codigo(), modulo.nombre(), modulo.icono(), modulo.orden(), modulo.soloAdmin()
            );
        }
        for (Map.Entry<String, Set<String>> entrada : PERMISOS_INICIALES.entrySet()) {
            String rol = entrada.getKey();
            Set<String> habilitados = entrada.getValue();
            for (DefinicionModulo modulo : MODULOS_INICIALES) {
                modulos.registrarPermisoSiNoExiste(rol, modulo.codigo(), habilitados.contains(modulo.codigo()));
            }
        }
    }
}
