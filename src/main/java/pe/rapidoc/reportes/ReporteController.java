package pe.rapidoc.reportes;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import pe.rapidoc.reportes.ReporteRepository.FilaCsv;
import pe.rapidoc.security.PermisoService;

@RestController
@RequestMapping("/api/reportes")
public class ReporteController {
    private final ReporteRepository reporteRepository;
    private final PermisoService permisoService;

    public ReporteController(ReporteRepository reporteRepository, PermisoService permisoService) {
        this.reporteRepository = reporteRepository;
        this.permisoService = permisoService;
    }

    @GetMapping("/resumen")
    public Map<String, Object> resumen(
            @RequestParam(required = false) String desde,
            @RequestParam(required = false) String hasta,
            Authentication auth) {
        verificarAcceso(auth);
        return reporteRepository.obtenerResumen(parsearFecha(desde), parsearFecha(hasta));
    }

    @GetMapping("/exportar.csv")
    public ResponseEntity<byte[]> exportarCsv(
            @RequestParam(required = false) String desde,
            @RequestParam(required = false) String hasta,
            Authentication auth) {
        verificarAcceso(auth);
        List<FilaCsv> filas = reporteRepository.listarDetalleExportacion(parsearFecha(desde), parsearFecha(hasta));
        StringBuilder csv = new StringBuilder();
        csv.append("cita_id,fecha,hora,paciente_usuario,paciente_nombre,medico_nombre,especialidad,urgencia,estado_cita,estado_pago,metodo_pago,codigo_operacion,monto\n");
        for (FilaCsv f : filas) {
            csv.append(f.citaId()).append(',')
                .append(escapar(f.fecha())).append(',')
                .append(escapar(f.hora())).append(',')
                .append(escapar(f.pacienteUsuario())).append(',')
                .append(escapar(f.pacienteNombre())).append(',')
                .append(escapar(f.medicoNombre())).append(',')
                .append(escapar(f.especialidad())).append(',')
                .append(f.urgencia()).append(',')
                .append(escapar(f.estadoCita())).append(',')
                .append(escapar(f.estadoPago())).append(',')
                .append(escapar(f.metodoPago())).append(',')
                .append(escapar(f.codigoOperacion())).append(',')
                .append(f.monto() != null ? f.monto().toPlainString() : "0.00")
                .append('\n');
        }
        byte[] bytes = csv.toString().getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"rapidoc-reporte.csv\"")
            .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
            .body(bytes);
    }

    private void verificarAcceso(Authentication auth) {
        boolean esAdmin = auth != null && auth.getAuthorities().stream()
            .anyMatch(a -> "ROLE_ADMINISTRADOR".equals(a.getAuthority()));
        if (!esAdmin && !permisoService.tienePermiso(auth, "REPORTES")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No tienes permisos para acceder a reportes.");
        }
    }

    private static LocalDate parsearFecha(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        try {
            return LocalDate.parse(valor.strip());
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fecha inválida (usa formato YYYY-MM-DD).");
        }
    }

    private static String escapar(String valor) {
        if (valor == null) return "";
        String limpio = valor.replace("\"", "\"\"");
        if (limpio.contains(",") || limpio.contains("\"") || limpio.contains("\n")) {
            return "\"" + limpio + "\"";
        }
        return limpio;
    }
}
