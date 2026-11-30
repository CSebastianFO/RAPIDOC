package pe.rapidoc.usuarios;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import pe.rapidoc.auth.CuentaRepository;
import pe.rapidoc.modulos.ModuloRepository;
import pe.rapidoc.modulos.ModuloRepository.ModuloDetalle;

@Service
public class UsuarioAdminService {
    public static final List<String> ROLES = List.of("PACIENTE", "MEDICO", "ASISTENTE", "ADMINISTRADOR");
    private static final Set<String> ROLES_SET = Set.copyOf(ROLES);

    private final CuentaRepository cuentaRepository;
    private final ModuloRepository moduloRepository;
    private final PasswordEncoder passwordEncoder;

    public UsuarioAdminService(
            CuentaRepository cuentaRepository,
            ModuloRepository moduloRepository,
            PasswordEncoder passwordEncoder) {
        this.cuentaRepository = cuentaRepository;
        this.moduloRepository = moduloRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public List<Map<String, String>> listarUsuarios() {
        return cuentaRepository.listarTodas();
    }

    public Map<String, String> crearUsuario(String usuarioRaw, String nombreRaw, String clave, String rolRaw) {
        String usuario = CuentaRepository.normalizar(usuarioRaw);
        String nombre = nombreRaw == null ? "" : nombreRaw.strip();
        String rol = validarRol(rolRaw);
        if (!CuentaRepository.usuarioValido(usuario) || !CuentaRepository.claveValida(clave)
                || nombre.isBlank() || nombre.length() > 100 || rol == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Datos inválidos. Verifica usuario, nombre, contraseña y rol.");
        }
        try {
            cuentaRepository.insertar(usuario, nombre, passwordEncoder.encode(clave), rol);
            return Map.of("usuario", usuario, "nombre", nombre, "rol", rol);
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El usuario ya está registrado.");
        }
    }

    public Map<String, String> cambiarRol(String usuarioTarget, String rolRaw, String usuarioActual) {
        String usuario = CuentaRepository.normalizar(usuarioTarget);
        String rol = validarRol(rolRaw);
        if (usuario.isBlank() || rol == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Usuario o rol inválido.");
        }
        if (usuario.equals(CuentaRepository.normalizar(usuarioActual)) && !"ADMINISTRADOR".equals(rol)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "No puedes quitarte el rol ADMINISTRADOR a ti mismo.");
        }
        if (!cuentaRepository.actualizarRol(usuario, rol)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuario no encontrado.");
        }
        return Map.of("usuario", usuario, "rol", rol);
    }

    public Map<String, Object> obtenerPermisos() {
        Map<String, List<String>> matriz = new LinkedHashMap<>();
        for (String rol : ROLES) {
            matriz.put(rol, moduloRepository.listarCodigosHabilitadosPorRol(rol));
        }
        Map<String, Object> resultado = new LinkedHashMap<>();
        resultado.put("roles", ROLES);
        resultado.put("modulos", moduloRepository.listarTodos());
        resultado.put("matriz", matriz);
        return resultado;
    }

    @Transactional
    public Map<String, Object> actualizarPermisos(String rolRaw, List<String> modulosSolicitados) {
        String rol = validarRol(rolRaw);
        if (rol == null || modulosSolicitados == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rol o lista de módulos inválida.");
        }
        Set<String> validos = moduloRepository.codigosExistentes();
        Set<String> solicitados = modulosSolicitados.stream()
            .filter(c -> c != null && !c.isBlank())
            .map(c -> c.strip().toUpperCase(Locale.ROOT))
            .collect(Collectors.toSet());

        if (!validos.containsAll(solicitados)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Uno o más módulos no existen.");
        }

        for (ModuloDetalle modulo : moduloRepository.listarTodos()) {
            boolean habilitado = solicitados.contains(modulo.codigo());
            if (modulo.soloAdmin()) {
                habilitado = "ADMINISTRADOR".equals(rol);
            }
            moduloRepository.guardarPermiso(rol, modulo.codigo(), habilitado);
        }

        return Map.of(
            "rol", rol,
            "modulos", moduloRepository.listarCodigosHabilitadosPorRol(rol)
        );
    }

    private static String validarRol(String rolRaw) {
        if (rolRaw == null) {
            return null;
        }
        String r = rolRaw.strip().toUpperCase(Locale.ROOT);
        return ROLES_SET.contains(r) ? r : null;
    }
}
