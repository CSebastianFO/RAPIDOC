package pe.rapidoc.auth;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import pe.rapidoc.modulos.ModuloRepository;

@RestController
public class AuthController {
    private final CuentaRepository cuentas;
    private final ModuloRepository modulos;
    private final PasswordEncoder encoder;

    public AuthController(CuentaRepository cuentas, ModuloRepository modulos, PasswordEncoder encoder) {
        this.cuentas = cuentas;
        this.modulos = modulos;
        this.encoder = encoder;
    }

    public record Registro(String nombre, String usuario, String clave) {}

    @GetMapping("/api/csrf")
    public Map<String, String> csrf(CsrfToken token) {
        return Map.of("cabecera", token.getHeaderName(), "token", token.getToken());
    }

    @PostMapping("/api/registro")
    public ResponseEntity<?> registro(@RequestBody Registro datos) {
        String usuario = CuentaRepository.normalizar(datos.usuario());
        String nombre = datos.nombre() == null ? "" : datos.nombre().strip();
        if (!CuentaRepository.usuarioValido(usuario) || !CuentaRepository.claveValida(datos.clave())
                || nombre.isBlank() || nombre.length() > 100) {
            return ResponseEntity.badRequest().body(Map.of("mensaje",
                "Ingresa un nombre, un usuario de 3 a 40 caracteres (letras, números, punto, guion o guion bajo) y una contraseña de al menos 10 caracteres y hasta 72 bytes."));
        }
        try {
            cuentas.insertar(usuario, nombre, encoder.encode(datos.clave()), "PACIENTE");
            return ResponseEntity.status(201).build();
        } catch (DuplicateKeyException e) {
            return ResponseEntity.status(409).body(Map.of("mensaje", "El usuario ya está registrado."));
        }
    }

    @GetMapping("/api/sesion")
    public Map<String, Object> sesion(Authentication auth) {
        Map<String, String> resumen = cuentas.buscarResumen(auth.getName());
        Map<String, Object> respuesta = new LinkedHashMap<>();
        respuesta.put("usuario", resumen.get("usuario"));
        respuesta.put("nombre", resumen.get("nombre"));
        respuesta.put("rol", resumen.get("rol"));
        respuesta.put("modulos", modulos.listarHabilitadosPorRol(resumen.get("rol")));
        return respuesta;
    }

    @GetMapping("/api/medico")
    public Map<String, String> medico(Authentication auth) {
        return Map.of("mensaje", "Sesión médica autorizada.", "usuario", auth.getName());
    }
}
