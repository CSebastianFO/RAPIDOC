package pe.rapidoc.citas;

import java.time.LocalDate;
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
import org.springframework.web.server.ResponseStatusException;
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

    public record CrearCitaRequest(Long medicoId, String fecha, String hora, String motivo, boolean urgencia) {}
    public record ActualizarEstadoRequest(String estado) {}

    @GetMapping("/api/especialidades")
    public List<Especialidad> listarEspecialidades() {
        return citaRepository.listarEspecialidades();
    }

    @GetMapping("/api/medicos")
    public List<MedicoResumen> buscarMedicos(
            @RequestParam(required = false) Long especialidadId,
            @RequestParam(required = false) String especialidad,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String fecha) {
        LocalDate fechaConsulta = parsearFechaOpcional(fecha);
        return citaRepository.buscarMedicos(especialidadId, especialidad, q, fechaConsulta);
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

    @PatchMapping("/api/citas/{id}/cancelar")
    public Map<String, Object> cancelarCita(@PathVariable long id, Authentication auth) {
        return citaRepository.cancelarCitaPaciente(id, auth.getName());
    }

    @GetMapping("/api/citas/agenda")
    public List<CitaAgenda> agendaMedico(
            @RequestParam(required = false) String fecha,
            Authentication auth) {
        LocalDate fechaConsulta = parsearFechaOpcional(fecha);
        return citaRepository.listarAgendaMedico(auth.getName(), fechaConsulta);
    }

    @PatchMapping("/api/citas/{id}/estado")
    public Map<String, Object> actualizarEstado(
            @PathVariable long id,
            @RequestBody ActualizarEstadoRequest datos,
            Authentication auth) {
        return citaRepository.actualizarEstadoCita(id, auth.getName(), datos.estado());
    }

    private static LocalDate parsearFechaOpcional(String fecha) {
        if (fecha == null || fecha.isBlank()) {
            return null;
        }
        try {
            return LocalDate.parse(fecha.strip());
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fecha inválida (usa formato YYYY-MM-DD).");
        }
    }
}
