package pe.rapidoc.pagos;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.rapidoc.pagos.PagoRepository.CitaPendientePago;
import pe.rapidoc.pagos.PagoRepository.PagoDetalle;

@RestController
@RequestMapping("/api/pagos")
public class PagoController {
    private final PagoRepository pagoRepository;

    public PagoController(PagoRepository pagoRepository) {
        this.pagoRepository = pagoRepository;
    }

    public record ProcesarPagoRequest(Long citaId, String metodoPago, String referencia) {}

    @GetMapping("/pendientes")
    public List<CitaPendientePago> pendientes(Authentication auth) {
        return pagoRepository.listarPendientesPaciente(auth.getName());
    }

    @GetMapping("/historial")
    public List<PagoDetalle> historial(Authentication auth) {
        return pagoRepository.listarHistorial(auth.getName(), esGestor(auth));
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> procesar(
            @RequestBody ProcesarPagoRequest datos,
            Authentication auth) {
        Map<String, Object> pago = pagoRepository.procesarPago(
            auth.getName(),
            esGestor(auth),
            datos.citaId(),
            datos.metodoPago(),
            datos.referencia()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(pago);
    }

    @GetMapping("/{id}/comprobante")
    public PagoDetalle comprobante(@PathVariable long id, Authentication auth) {
        return pagoRepository.obtenerComprobante(id, auth.getName(), esGestor(auth));
    }

    private static boolean esGestor(Authentication auth) {
        for (GrantedAuthority ga : auth.getAuthorities()) {
            String role = ga.getAuthority();
            if ("ROLE_ASISTENTE".equals(role) || "ROLE_ADMINISTRADOR".equals(role)) {
                return true;
            }
        }
        return false;
    }
}
