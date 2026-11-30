package pe.rapidoc.usuarios;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class UsuarioAdminController {
    private final UsuarioAdminService usuarioAdminService;

    public UsuarioAdminController(UsuarioAdminService usuarioAdminService) {
        this.usuarioAdminService = usuarioAdminService;
    }

    public record CrearUsuarioRequest(String usuario, String nombre, String clave, String rol) {}
    public record CambiarRolRequest(String rol) {}
    public record ActualizarPermisosRequest(String rol, List<String> modulos) {}

    @GetMapping("/usuarios")
    public List<Map<String, String>> listarUsuarios() {
        return usuarioAdminService.listarUsuarios();
    }

    @PostMapping("/usuarios")
    public ResponseEntity<Map<String, String>> crearUsuario(@RequestBody CrearUsuarioRequest datos) {
        Map<String, String> creado = usuarioAdminService.crearUsuario(
            datos.usuario(),
            datos.nombre(),
            datos.clave(),
            datos.rol()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(creado);
    }

    @PatchMapping("/usuarios/{usuario}/rol")
    public Map<String, String> cambiarRol(
            @PathVariable String usuario,
            @RequestBody CambiarRolRequest datos,
            Authentication auth) {
        return usuarioAdminService.cambiarRol(usuario, datos.rol(), auth.getName());
    }

    @GetMapping("/permisos")
    public Map<String, Object> obtenerPermisos() {
        return usuarioAdminService.obtenerPermisos();
    }

    @PutMapping("/permisos")
    public Map<String, Object> actualizarPermisos(@RequestBody ActualizarPermisosRequest datos) {
        return usuarioAdminService.actualizarPermisos(datos.rol(), datos.modulos());
    }
}
