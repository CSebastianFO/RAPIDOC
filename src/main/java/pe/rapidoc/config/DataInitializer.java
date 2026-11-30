package pe.rapidoc.config;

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
import pe.rapidoc.modulos.ModuloRepository;

@Component
public class DataInitializer implements ApplicationRunner {
    private record DefinicionModulo(String codigo, String nombre, String icono, int orden, boolean soloAdmin) {}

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

    private final CuentaRepository cuentas;
    private final ModuloRepository modulos;
    private final CitaRepository citas;
    private final PasswordEncoder encoder;
    private final String medicoUsuario;
    private final String medicoClave;
    private final String adminUsuario;
    private final String adminClave;

    public DataInitializer(
            CuentaRepository cuentas,
            ModuloRepository modulos,
            CitaRepository citas,
            PasswordEncoder encoder,
            @Value("${rapidoc.medico.usuario:}") String medicoUsuario,
            @Value("${rapidoc.medico.clave:}") String medicoClave,
            @Value("${rapidoc.admin.usuario:}") String adminUsuario,
            @Value("${rapidoc.admin.clave:}") String adminClave) {
        this.cuentas = cuentas;
        this.modulos = modulos;
        this.citas = citas;
        this.encoder = encoder;
        this.medicoUsuario = medicoUsuario;
        this.medicoClave = medicoClave;
        this.adminUsuario = adminUsuario;
        this.adminClave = adminClave;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!medicoUsuario.isEmpty() || !medicoClave.isEmpty()) {
            altaCuentaEspecial(medicoUsuario, medicoClave, "Profesional médico", "MEDICO",
                "RAPIDOC_MEDICO_USUARIO y RAPIDOC_MEDICO_CLAVE");
        }
        if (!adminUsuario.isEmpty() || !adminClave.isEmpty()) {
            altaCuentaEspecial(adminUsuario, adminClave, "Administrador", "ADMINISTRADOR",
                "RAPIDOC_ADMIN_USUARIO y RAPIDOC_ADMIN_CLAVE");
        }
        cargarModulosYPermisos();
    }

    private void altaCuentaEspecial(String entrada, String clave, String nombre, String rolEsperado, String variables) {
        String usuario = CuentaRepository.normalizar(entrada);
        if (!CuentaRepository.usuarioValido(usuario) || !CuentaRepository.claveValida(clave)) {
            throw new IllegalArgumentException("Revisa " + variables + ".");
        }
        try {
            cuentas.insertar(usuario, nombre, encoder.encode(clave), rolEsperado);
        } catch (DuplicateKeyException e) {
            cuentas.actualizarClaveYRol(usuario, encoder.encode(clave), rolEsperado);
        }
        if ("MEDICO".equals(rolEsperado)) {
            citas.registrarMedicoSiNoExiste(
                usuario,
                "Medicina General",
                "054321",
                "102-A",
                new java.math.BigDecimal("80.00")
            );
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
