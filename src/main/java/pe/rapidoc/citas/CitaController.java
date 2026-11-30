package pe.rapidoc.citas;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import pe.rapidoc.citas.CitaRepository.CitaAgenda;
import pe.rapidoc.citas.CitaRepository.CitaPaciente;
import pe.rapidoc.citas.CitaRepository.Especialidad;
import pe.rapidoc.citas.CitaRepository.MedicoResumen;

@RestController
public class CitaController {
    private final CitaRepository citaRepository;

    public CitaController(CitaRepository citaRepository) {
        this.citaRepository = citaRepository;
    }

    public record CrearCitaRequest(Long medicoId, String fecha, String hora, String motivo, String urgencia) {}
    public record ActualizarEstadoRequest(String estado) {}

    @GetMapping("/api/especialidades")
    public List<Especialidad> listarEspecialidades() {
        return citaRepository.listarEspecialidades();
    }

    @GetMapping("/api/medicos")
    public List<MedicoResumen> buscarMedicos(
            @RequestParam(required = false) Long especialidadId,
            @RequestParam(required = false) String q) {
        return citaRepository.buscarMedicos(especialidadId, q);
    }

    @GetMapping("/api/citas/mias")
    public List<CitaPaciente> misCitas(Authentication auth) {
        return citaRepository.listarCitasPaciente(auth.getName());
    }

    @PostMapping("/api/citas")
    public ResponseEntity<Map<String, Object>> crearCita(
            @RequestBody CrearCitaRequest datos,
            Authentication auth) {
        Map<String, Object> creada = citaRepository.crearCita(
            auth.getName(),
            datos.medicoId(),
            datos.fecha(),
            datos.hora(),
            datos.motivo(),
            datos.urgencia()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(creada);
    }

    @GetMapping("/api/citas/agenda")
    public List<CitaAgenda> agendaMedico(Authentication auth) {
        return citaRepository.listarAgendaMedico(auth.getName());
    }

    @PatchMapping("/api/citas/{id}/estado")
    public Map<String, Object> actualizarEstado(
            @PathVariable long id,
            @RequestBody ActualizarEstadoRequest datos,
            Authentication auth) {
        return citaRepository.actualizarEstadoCita(id, auth.getName(), datos.estado());
    }
}
