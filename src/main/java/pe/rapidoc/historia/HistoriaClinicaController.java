package pe.rapidoc.historia;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.rapidoc.historia.HistoriaClinicaRepository.AtencionDetalle;

@RestController
@RequestMapping("/api/historia-clinica")
public class HistoriaClinicaController {
    private final HistoriaClinicaRepository repository;

    public HistoriaClinicaController(HistoriaClinicaRepository repository) {
        this.repository = repository;
    }

    public record RegistrarAtencionRequest(
        Long citaId,
        String diagnostico,
        String tratamiento,
        String receta,
        String observaciones
    ) {}

    @PostMapping
    public ResponseEntity<Map<String, Object>> registrar(
            @RequestBody RegistrarAtencionRequest datos,
            Authentication auth) {
        Map<String, Object> creada = repository.registrarAtencion(
            auth.getName(),
            datos.citaId(),
            datos.diagnostico(),
            datos.tratamiento(),
            datos.receta(),
            datos.observaciones()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(creada);
    }

    @GetMapping("/mia")
    public List<AtencionDetalle> miHistoria(Authentication auth) {
        return repository.listarPorPaciente(auth.getName());
    }

    @GetMapping("/paciente/{usuario}")
    public List<AtencionDetalle> historiaPaciente(@PathVariable String usuario) {
        return repository.listarPorPaciente(usuario);
    }
}
