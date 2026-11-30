package pe.rapidoc.perfil;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import pe.rapidoc.auth.CuentaRepository;
import pe.rapidoc.auth.CuentaRepository.CuentaAuth;

@RestController
@RequestMapping("/api/perfil")
public class PerfilController {
    private final CuentaRepository cuentas;
    private final PasswordEncoder encoder;

    public PerfilController(CuentaRepository cuentas, PasswordEncoder encoder) {
        this.cuentas = cuentas;
        this.encoder = encoder;
    }

    public record CambiarClaveRequest(String claveActual, String claveNueva) {}

    @GetMapping
    public Map<String, String> obtenerPerfil(Authentication auth) {
        return cuentas.buscarResumen(auth.getName());
    }

    @PatchMapping("/clave")
    public Map<String, String> cambiarClave(@RequestBody CambiarClaveRequest datos, Authentication auth) {
        if (datos.claveActual() == null || datos.claveActual().isBlank()
                || !CuentaRepository.claveValida(datos.claveNueva())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Ingresa tu contraseña actual y una nueva de al menos 10 caracteres y hasta 72 bytes."
            );
        }
        CuentaAuth cuenta = cuentas.buscarParaLogin(auth.getName())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cuenta no encontrada."));
        if (!encoder.matches(datos.claveActual(), cuenta.claveHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La contraseña actual no es correcta.");
        }
        cuentas.actualizarClave(cuenta.usuario(), encoder.encode(datos.claveNueva()));
        return Map.of("mensaje", "Contraseña actualizada correctamente.");
    }
}
