package pe.rapidoc.recepcion;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import pe.rapidoc.pagos.PagoRepository;

@RestController
@RequestMapping("/api/recepcion")
public class RecepcionController {
    private final JdbcTemplate db;
    private final PagoRepository pagoRepository;

    public RecepcionController(JdbcTemplate db, PagoRepository pagoRepository) {
        this.db = db;
        this.pagoRepository = pagoRepository;
    }

    public record CitaRecepcion(
        long id,
        String pacienteUsuario,
        String pacienteNombre,
        String medicoNombre,
        String especialidad,
        String consultorio,
        String fecha,
        String hora,
        String motivo,
        boolean urgencia,
        String estado,
        BigDecimal monto,
        String estadoPago
    ) {}

    public record ConfirmarRecepcionRequest(boolean registrarPago, String metodoPago, String referencia) {}

    @GetMapping("/citas")
    public List<CitaRecepcion> listarPorFecha(@RequestParam(required = false) String fecha) {
        LocalDate fechaConsulta;
        if (fecha == null || fecha.isBlank()) {
            fechaConsulta = LocalDate.now();
        } else {
            try {
                fechaConsulta = LocalDate.parse(fecha.strip());
            } catch (Exception ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fecha inválida (usa formato YYYY-MM-DD).");
            }
        }
        return db.query(
            """
            SELECT ct.id, ct.paciente_usuario, pac.nombre AS paciente_nombre,
                   med_cta.nombre AS medico_nombre, e.nombre AS especialidad, m.consultorio,
                   ct.fecha, ct.hora, ct.motivo, ct.urgencia, ct.estado, ct.monto, ct.estado_pago
            FROM citas ct
            INNER JOIN cuentas pac ON pac.usuario = ct.paciente_usuario
            INNER JOIN medicos m ON m.id = ct.medico_id
            INNER JOIN cuentas med_cta ON med_cta.usuario = m.usuario
            INNER JOIN especialidades e ON e.id = m.especialidad_id
            WHERE ct.fecha = ?
            ORDER BY ct.urgencia DESC, ct.hora ASC, ct.id ASC
            """,
            (rs, n) -> new CitaRecepcion(
                rs.getLong("id"),
                rs.getString("paciente_usuario"),
                rs.getString("paciente_nombre"),
                rs.getString("medico_nombre"),
                rs.getString("especialidad"),
                rs.getString("consultorio"),
                rs.getDate("fecha").toLocalDate().toString(),
                rs.getString("hora"),
                rs.getString("motivo"),
                rs.getBoolean("urgencia"),
                rs.getString("estado"),
                rs.getBigDecimal("monto"),
                rs.getString("estado_pago")
            ),
            Date.valueOf(fechaConsulta)
        );
    }

    @PatchMapping("/citas/{id}/confirmar")
    @Transactional
    public Map<String, Object> confirmarLlegada(
            @PathVariable long id,
            @RequestBody(required = false) ConfirmarRecepcionRequest datos,
            Authentication auth) {
        List<Map<String, Object>> citas = db.queryForList(
            "SELECT id, estado, estado_pago FROM citas WHERE id = ?",
            id
        );
        if (citas.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cita no encontrada.");
        }
        String estadoActual = (String) citas.get(0).get("estado");
        String estadoPagoActual = (String) citas.get(0).get("estado_pago");
        if ("CANCELADA".equals(estadoActual) || "ATENDIDA".equals(estadoActual)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La cita no puede confirmarse en su estado actual.");
        }

        db.update("UPDATE citas SET estado = 'CONFIRMADA' WHERE id = ?", id);

        Map<String, Object> respuesta = new LinkedHashMap<>();
        respuesta.put("id", id);
        respuesta.put("estado", "CONFIRMADA");

        if (datos != null && datos.registrarPago()) {
            if ("PAGADO".equals(estadoPagoActual)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta cita ya fue pagada anteriormente.");
            }
            String metodo = (datos.metodoPago() == null || datos.metodoPago().isBlank()) ? "TARJETA" : datos.metodoPago();
            Map<String, Object> pago = pagoRepository.procesarPago(auth.getName(), true, id, metodo, datos.referencia());
            respuesta.put("estadoPago", "PAGADO");
            respuesta.put("pago", pago);
        } else {
            respuesta.put("estadoPago", estadoPagoActual);
        }

        return respuesta;
    }
}
