package pe.rapidoc.inicio;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.rapidoc.auth.CuentaRepository;

@RestController
@RequestMapping("/api/inicio")
public class InicioController {
    private final JdbcTemplate db;
    private final CuentaRepository cuentas;

    public InicioController(JdbcTemplate db, CuentaRepository cuentas) {
        this.db = db;
        this.cuentas = cuentas;
    }

    @GetMapping("/resumen")
    public Map<String, Object> resumen(Authentication auth) {
        String usuario = auth.getName();
        Map<String, String> cuenta = cuentas.buscarResumen(usuario);
        String rol = cuenta.get("rol");
        LocalDate hoy = LocalDate.now();

        Map<String, Object> respuesta = new LinkedHashMap<>();
        respuesta.put("rol", rol);
        respuesta.put("nombre", cuenta.get("nombre"));

        switch (rol) {
            case "PACIENTE" -> {
                List<Map<String, Object>> proximas = db.query(
                    """
                    SELECT ct.id, ct.fecha, ct.hora, c.nombre AS medico_nombre, e.nombre AS especialidad, ct.estado
                    FROM citas ct
                    INNER JOIN medicos m ON m.id = ct.medico_id
                    INNER JOIN cuentas c ON c.usuario = m.usuario
                    INNER JOIN especialidades e ON e.id = m.especialidad_id
                    WHERE ct.paciente_usuario = ? AND ct.fecha >= ? AND ct.estado <> 'CANCELADA'
                    ORDER BY ct.fecha ASC, ct.hora ASC
                    LIMIT 1
                    """,
                    (rs, n) -> Map.of(
                        "id", rs.getLong("id"),
                        "fecha", rs.getDate("fecha").toLocalDate().toString(),
                        "hora", rs.getString("hora"),
                        "medicoNombre", rs.getString("medico_nombre"),
                        "especialidad", rs.getString("especialidad"),
                        "estado", rs.getString("estado")
                    ),
                    usuario, Date.valueOf(hoy)
                );
                Long pendientesPago = db.queryForObject(
                    "SELECT COUNT(*) FROM citas WHERE paciente_usuario = ? AND estado_pago = 'PENDIENTE' AND estado <> 'CANCELADA'",
                    Long.class,
                    usuario
                );
                Long totalAtenciones = db.queryForObject(
                    "SELECT COUNT(*) FROM atenciones_clinicas WHERE paciente_usuario = ?",
                    Long.class,
                    usuario
                );
                respuesta.put("proximaCita", proximas.isEmpty() ? null : proximas.get(0));
                respuesta.put("pendientesPago", pendientesPago != null ? pendientesPago : 0L);
                respuesta.put("totalAtenciones", totalAtenciones != null ? totalAtenciones : 0L);
            }
            case "MEDICO" -> {
                Long citasHoy = db.queryForObject(
                    """
                    SELECT COUNT(*) FROM citas ct
                    INNER JOIN medicos m ON m.id = ct.medico_id
                    WHERE m.usuario = ? AND ct.fecha = ? AND ct.estado <> 'CANCELADA'
                    """,
                    Long.class,
                    usuario, Date.valueOf(hoy)
                );
                Long urgentesPendientes = db.queryForObject(
                    """
                    SELECT COUNT(*) FROM citas ct
                    INNER JOIN medicos m ON m.id = ct.medico_id
                    WHERE m.usuario = ? AND ct.urgencia = TRUE AND ct.estado IN ('PENDIENTE', 'CONFIRMADA')
                    """,
                    Long.class,
                    usuario
                );
                Long citasAtendidas = db.queryForObject(
                    """
                    SELECT COUNT(*) FROM citas ct
                    INNER JOIN medicos m ON m.id = ct.medico_id
                    WHERE m.usuario = ? AND ct.estado = 'ATENDIDA'
                    """,
                    Long.class,
                    usuario
                );
                respuesta.put("citasHoy", citasHoy != null ? citasHoy : 0L);
                respuesta.put("urgentesPendientes", urgentesPendientes != null ? urgentesPendientes : 0L);
                respuesta.put("citasAtendidas", citasAtendidas != null ? citasAtendidas : 0L);
            }
            case "ASISTENTE" -> {
                Long porConfirmarHoy = db.queryForObject(
                    "SELECT COUNT(*) FROM citas WHERE fecha = ? AND estado = 'PENDIENTE'",
                    Long.class,
                    Date.valueOf(hoy)
                );
                Long pagosPendientes = db.queryForObject(
                    "SELECT COUNT(*) FROM citas WHERE estado_pago = 'PENDIENTE' AND estado <> 'CANCELADA'",
                    Long.class
                );
                respuesta.put("porConfirmarHoy", porConfirmarHoy != null ? porConfirmarHoy : 0L);
                respuesta.put("pagosPendientes", pagosPendientes != null ? pagosPendientes : 0L);
            }
            case "ADMINISTRADOR" -> {
                LocalDate inicioMes = hoy.withDayOfMonth(1);
                LocalDate finMes = hoy.withDayOfMonth(hoy.lengthOfMonth());
                Long totalUsuarios = db.queryForObject("SELECT COUNT(*) FROM cuentas", Long.class);
                Long totalMedicos = db.queryForObject("SELECT COUNT(*) FROM medicos", Long.class);
                Long citasMes = db.queryForObject(
                    "SELECT COUNT(*) FROM citas WHERE fecha >= ? AND fecha <= ?",
                    Long.class,
                    Date.valueOf(inicioMes), Date.valueOf(finMes)
                );
                BigDecimal recaudacionTotal = db.queryForObject(
                    "SELECT COALESCE(SUM(monto), 0) FROM pagos WHERE estado = 'PAGADO'",
                    BigDecimal.class
                );
                respuesta.put("totalUsuarios", totalUsuarios != null ? totalUsuarios : 0L);
                respuesta.put("totalMedicos", totalMedicos != null ? totalMedicos : 0L);
                respuesta.put("citasMes", citasMes != null ? citasMes : 0L);
                respuesta.put("recaudacionTotal", recaudacionTotal != null ? recaudacionTotal : BigDecimal.ZERO);
            }
            default -> {
            }
        }
        return respuesta;
    }
}
