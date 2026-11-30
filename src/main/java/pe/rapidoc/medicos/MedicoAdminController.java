package pe.rapidoc.medicos;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.rapidoc.medicos.MedicoAdminRepository.CuentaMedicoDisponible;
import pe.rapidoc.medicos.MedicoAdminRepository.EspecialidadItem;
import pe.rapidoc.medicos.MedicoAdminRepository.MedicoAdminItem;

@RestController
@RequestMapping("/api/admin")
public class MedicoAdminController {
    private final MedicoAdminRepository repository;

    public MedicoAdminController(MedicoAdminRepository repository) {
        this.repository = repository;
    }

    public record CrearEspecialidadRequest(String nombre, String descripcion) {}
    public record CrearMedicoRequest(String usuario, Long especialidadId, String cmp, String consultorio, BigDecimal tarifa) {}
    public record ActualizarMedicoRequest(Long especialidadId, String consultorio, BigDecimal tarifa) {}

    @GetMapping("/especialidades")
    public List<EspecialidadItem> listarEspecialidades() {
        return repository.listarEspecialidades();
    }

    @PostMapping("/especialidades")
    public ResponseEntity<EspecialidadItem> crearEspecialidad(@RequestBody CrearEspecialidadRequest datos) {
        EspecialidadItem creada = repository.crearEspecialidad(datos.nombre(), datos.descripcion());
        return ResponseEntity.status(HttpStatus.CREATED).body(creada);
    }

    @GetMapping("/medicos")
    public List<MedicoAdminItem> listarMedicos() {
        return repository.listarMedicos();
    }

    @GetMapping("/medicos/disponibles")
    public List<CuentaMedicoDisponible> cuentasDisponibles() {
        return repository.listarCuentasMedicoDisponibles();
    }

    @PostMapping("/medicos")
    public ResponseEntity<Map<String, Object>> crearMedico(@RequestBody CrearMedicoRequest datos) {
        Map<String, Object> creado = repository.crearPerfilMedico(
            datos.usuario(),
            datos.especialidadId(),
            datos.cmp(),
            datos.consultorio(),
            datos.tarifa()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(creado);
    }

    @PutMapping("/medicos/{id}")
    public Map<String, Object> actualizarMedico(
            @PathVariable long id,
            @RequestBody ActualizarMedicoRequest datos) {
        return repository.actualizarMedico(id, datos.especialidadId(), datos.consultorio(), datos.tarifa());
    }
}
