package pe.rapidoc.modulos;

import java.util.Locale;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import pe.rapidoc.security.PermisoService;

@RestController
public class ModuloController {
    private final PermisoService permisoService;
    private final ModuloRepository moduloRepository;

    public ModuloController(PermisoService permisoService, ModuloRepository moduloRepository) {
        this.permisoService = permisoService;
        this.moduloRepository = moduloRepository;
    }

    @GetMapping("/api/modulos/{codigo}/estado")
    public ResponseEntity<?> estado(@PathVariable String codigo, Authentication auth) {
        if (!permisoService.tienePermiso(auth, codigo)) {
            return ResponseEntity.status(403).body(
                Map.of("error", "No tienes permisos para acceder a este módulo.")
            );
        }
        String normalizado = codigo.strip().toUpperCase(Locale.ROOT);
        return moduloRepository.buscarPorCodigo(normalizado)
            .<ResponseEntity<?>>map(m -> ResponseEntity.ok(Map.of(
                "codigo", m.codigo(),
                "nombre", m.nombre(),
                "habilitado", true,
                "estado", "PLACEHOLDER",
                "mensaje", "Módulo habilitado y listo para integración de datos."
            )))
            .orElseGet(() -> ResponseEntity.status(403).body(
                Map.of("error", "No tienes permisos para acceder a este módulo.")
            ));
    }
}
