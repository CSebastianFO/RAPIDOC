package pe.rapidoc.reportes;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ReporteRepository {
    private static final List<String> ESTADOS_CITA = List.of("PENDIENTE", "CONFIRMADA", "ATENDIDA", "CANCELADA");
    private static final List<String> METODOS_PAGO = List.of("TARJETA", "YAPE_PLIN", "TRANSFERENCIA");

    private final JdbcTemplate db;

    public ReporteRepository(JdbcTemplate db) {
        this.db = db;
    }

    public record RendimientoMedico(
        String medicoNombre,
        String especialidad,
        long citasAtendidas,
        BigDecimal montoRecaudado
    ) {}

    public record FilaCsv(
        long citaId,
        String fecha,
        String hora,
        String pacienteUsuario,
        String pacienteNombre,
        String medicoNombre,
        String especialidad,
        boolean urgencia,
        String estadoCita,
        String estadoPago,
        String metodoPago,
        String codigoOperacion,
        BigDecimal monto
    ) {}

    public Map<String, Object> obtenerResumen(LocalDate desde, LocalDate hasta) {
        String filtroFecha = construirFiltroFecha(desde, hasta);
        Object[] args = argumentosFecha(desde, hasta);

        Long totalCitas = db.queryForObject(
            "SELECT COUNT(*) FROM citas ct WHERE 1=1" + filtroFecha,
            Long.class,
            args
        );
        Long urgencias = db.queryForObject(
            "SELECT COUNT(*) FROM citas ct WHERE ct.urgencia = TRUE" + filtroFecha,
            Long.class,
            args
        );
        Long urgenciasAtendidas = db.queryForObject(
            "SELECT COUNT(*) FROM citas ct WHERE ct.urgencia = TRUE AND ct.estado = 'ATENDIDA'" + filtroFecha,
            Long.class,
            args
        );

        Map<String, Long> porEstado = new LinkedHashMap<>();
        for (String est : ESTADOS_CITA) {
            porEstado.put(est, 0L);
        }
        db.query(
            "SELECT ct.estado, COUNT(*) AS total FROM citas ct WHERE 1=1" + filtroFecha + " GROUP BY ct.estado",
            (rs) -> {
                porEstado.put(rs.getString("estado"), rs.getLong("total"));
            },
            args
        );

        BigDecimal recaudacionTotal = db.queryForObject(
            """
            SELECT COALESCE(SUM(p.monto), 0)
            FROM pagos p
            INNER JOIN citas ct ON ct.id = p.cita_id
            WHERE p.estado = 'PAGADO'
            """ + filtroFecha,
            BigDecimal.class,
            args
        );

        BigDecimal montoPendiente = db.queryForObject(
            """
            SELECT COALESCE(SUM(ct.monto), 0)
            FROM citas ct
            WHERE ct.estado_pago = 'PENDIENTE' AND ct.estado <> 'CANCELADA'
            """ + filtroFecha,
            BigDecimal.class,
            args
        );

        Map<String, BigDecimal> porMetodoPago = new LinkedHashMap<>();
        for (String metodo : METODOS_PAGO) {
            porMetodoPago.put(metodo, BigDecimal.ZERO);
        }
        db.query(
            """
            SELECT p.metodo_pago, COALESCE(SUM(p.monto), 0) AS total
            FROM pagos p
            INNER JOIN citas ct ON ct.id = p.cita_id
            WHERE p.estado = 'PAGADO'
            """ + filtroFecha + " GROUP BY p.metodo_pago",
            (rs) -> {
                porMetodoPago.put(rs.getString("metodo_pago"), rs.getBigDecimal("total"));
            },
            args
        );

        List<RendimientoMedico> rendimiento = db.query(
            """
            SELECT med_cta.nombre AS medico_nombre,
                   e.nombre AS especialidad,
                   COALESCE(SUM(CASE WHEN ct.estado = 'ATENDIDA' THEN 1 ELSE 0 END), 0) AS citas_atendidas,
                   COALESCE(SUM(CASE WHEN p.estado = 'PAGADO' THEN p.monto ELSE 0 END), 0) AS monto_recaudado
            FROM medicos m
            INNER JOIN cuentas med_cta ON med_cta.usuario = m.usuario
            INNER JOIN especialidades e ON e.id = m.especialidad_id
            LEFT JOIN citas ct ON ct.medico_id = m.id
            """ + (desde != null ? " AND ct.fecha >= ?" : "") + (hasta != null ? " AND ct.fecha <= ?" : "") + """
            LEFT JOIN pagos p ON p.cita_id = ct.id
            GROUP BY m.id, med_cta.nombre, e.nombre
            ORDER BY citas_atendidas DESC, monto_recaudado DESC, med_cta.nombre ASC
            """,
            (rs, n) -> new RendimientoMedico(
                rs.getString("medico_nombre"),
                rs.getString("especialidad"),
                rs.getLong("citas_atendidas"),
                rs.getBigDecimal("monto_recaudado")
            ),
            args
        );

        Map<String, Object> kpisCitas = new LinkedHashMap<>();
        kpisCitas.put("total", totalCitas != null ? totalCitas : 0L);
        kpisCitas.put("urgencias", urgencias != null ? urgencias : 0L);
        kpisCitas.put("urgenciasAtendidas", urgenciasAtendidas != null ? urgenciasAtendidas : 0L);
        kpisCitas.put("porEstado", porEstado);

        Map<String, Object> kpisFinancieros = new LinkedHashMap<>();
        kpisFinancieros.put("recaudacionTotal", recaudacionTotal != null ? recaudacionTotal : BigDecimal.ZERO);
        kpisFinancieros.put("montoPendiente", montoPendiente != null ? montoPendiente : BigDecimal.ZERO);
        kpisFinancieros.put("porMetodo", porMetodoPago);

        Map<String, Object> resultado = new LinkedHashMap<>();
        resultado.put("desde", desde != null ? desde.toString() : null);
        resultado.put("hasta", hasta != null ? hasta.toString() : null);
        resultado.put("citas", kpisCitas);
        resultado.put("finanzas", kpisFinancieros);
        resultado.put("rendimientoMedicos", rendimiento);
        return resultado;
    }

    public List<FilaCsv> listarDetalleExportacion(LocalDate desde, LocalDate hasta) {
        String filtroFecha = construirFiltroFecha(desde, hasta);
        Object[] args = argumentosFecha(desde, hasta);
        return db.query(
            """
            SELECT ct.id AS cita_id, ct.fecha, ct.hora, ct.paciente_usuario, pac.nombre AS paciente_nombre,
                   med_cta.nombre AS medico_nombre, e.nombre AS especialidad, ct.urgencia,
                   ct.estado AS estado_cita, ct.estado_pago, p.metodo_pago, p.codigo_operacion, ct.monto
            FROM citas ct
            INNER JOIN cuentas pac ON pac.usuario = ct.paciente_usuario
            INNER JOIN medicos m ON m.id = ct.medico_id
            INNER JOIN cuentas med_cta ON med_cta.usuario = m.usuario
            INNER JOIN especialidades e ON e.id = m.especialidad_id
            LEFT JOIN pagos p ON p.cita_id = ct.id
            WHERE 1=1
            """ + filtroFecha + " ORDER BY ct.fecha DESC, ct.hora DESC, ct.id DESC",
            (rs, n) -> new FilaCsv(
                rs.getLong("cita_id"),
                rs.getDate("fecha").toLocalDate().toString(),
                rs.getString("hora"),
                rs.getString("paciente_usuario"),
                rs.getString("paciente_nombre"),
                rs.getString("medico_nombre"),
                rs.getString("especialidad"),
                rs.getBoolean("urgencia"),
                rs.getString("estado_cita"),
                rs.getString("estado_pago"),
                rs.getString("metodo_pago"),
                rs.getString("codigo_operacion"),
                rs.getBigDecimal("monto")
            ),
            args
        );
    }

    private static String construirFiltroFecha(LocalDate desde, LocalDate hasta) {
        StringBuilder sb = new StringBuilder();
        if (desde != null) sb.append(" AND ct.fecha >= ?");
        if (hasta != null) sb.append(" AND ct.fecha <= ?");
        return sb.toString();
    }

    private static Object[] argumentosFecha(LocalDate desde, LocalDate hasta) {
        if (desde != null && hasta != null) {
            return new Object[]{Date.valueOf(desde), Date.valueOf(hasta)};
        }
        if (desde != null) {
            return new Object[]{Date.valueOf(desde)};
        }
        if (hasta != null) {
            return new Object[]{Date.valueOf(hasta)};
        }
        return new Object[]{};
    }
}
