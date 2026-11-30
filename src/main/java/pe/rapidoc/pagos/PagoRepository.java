package pe.rapidoc.pagos;

import java.math.BigDecimal;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Repository
public class PagoRepository {
    private static final Set<String> METODOS_VALIDOS = Set.of("TARJETA", "YAPE_PLIN", "TRANSFERENCIA");
    private static final DateTimeFormatter FECHA_OP = DateTimeFormatter.BASIC_ISO_DATE;

    private final JdbcTemplate db;

    public PagoRepository(JdbcTemplate db) {
        this.db = db;
    }

    public record CitaPendientePago(
        long citaId,
        String medicoNombre,
        String especialidad,
        String consultorio,
        String fecha,
        String hora,
        String motivo,
        BigDecimal monto
    ) {}

    public record PagoDetalle(
        long id,
        long citaId,
        String pacienteUsuario,
        String pacienteNombre,
        String medicoNombre,
        String especialidad,
        String consultorio,
        String fechaCita,
        String horaCita,
        String motivo,
        BigDecimal monto,
        String metodoPago,
        String codigoOperacion,
        String estado,
        String fechaPago
    ) {}

    private record CitaParaCobro(
        long id,
        String pacienteUsuario,
        String estado,
        String estadoPago,
        BigDecimal monto
    ) {}

    public List<CitaPendientePago> listarPendientesPaciente(String pacienteUsuario) {
        return db.query(
            """
            SELECT ct.id AS cita_id, c.nombre AS medico_nombre, e.nombre AS especialidad,
                   m.consultorio, ct.fecha, ct.hora, ct.motivo, ct.monto
            FROM citas ct
            INNER JOIN medicos m ON m.id = ct.medico_id
            INNER JOIN cuentas c ON c.usuario = m.usuario
            INNER JOIN especialidades e ON e.id = m.especialidad_id
            WHERE ct.paciente_usuario = ?
              AND ct.estado_pago = 'PENDIENTE'
              AND ct.estado <> 'CANCELADA'
            ORDER BY ct.fecha ASC, ct.hora ASC
            """,
            (rs, n) -> new CitaPendientePago(
                rs.getLong("cita_id"),
                rs.getString("medico_nombre"),
                rs.getString("especialidad"),
                rs.getString("consultorio"),
                rs.getDate("fecha").toLocalDate().toString(),
                rs.getString("hora"),
                rs.getString("motivo"),
                rs.getBigDecimal("monto")
            ),
            pacienteUsuario
        );
    }

    public List<PagoDetalle> listarHistorial(String usuario, boolean verTodos) {
        String baseSql = """
            SELECT p.id, p.cita_id, p.paciente_usuario, pac.nombre AS paciente_nombre,
                   med_cta.nombre AS medico_nombre, e.nombre AS especialidad, m.consultorio,
                   ct.fecha AS fecha_cita, ct.hora AS hora_cita, ct.motivo,
                   p.monto, p.metodo_pago, p.codigo_operacion, p.estado, p.fecha_pago
            FROM pagos p
            INNER JOIN citas ct ON ct.id = p.cita_id
            INNER JOIN cuentas pac ON pac.usuario = p.paciente_usuario
            INNER JOIN medicos m ON m.id = ct.medico_id
            INNER JOIN cuentas med_cta ON med_cta.usuario = m.usuario
            INNER JOIN especialidades e ON e.id = m.especialidad_id
            """;
        if (verTodos) {
            return db.query(baseSql + " ORDER BY p.fecha_pago DESC, p.id DESC", (rs, n) -> mapearPago(rs));
        }
        return db.query(
            baseSql + " WHERE p.paciente_usuario = ? ORDER BY p.fecha_pago DESC, p.id DESC",
            (rs, n) -> mapearPago(rs),
            usuario
        );
    }

    public PagoDetalle obtenerComprobante(long pagoId, String usuario, boolean esGestor) {
        List<PagoDetalle> lista = db.query(
            """
            SELECT p.id, p.cita_id, p.paciente_usuario, pac.nombre AS paciente_nombre,
                   med_cta.nombre AS medico_nombre, e.nombre AS especialidad, m.consultorio,
                   ct.fecha AS fecha_cita, ct.hora AS hora_cita, ct.motivo,
                   p.monto, p.metodo_pago, p.codigo_operacion, p.estado, p.fecha_pago
            FROM pagos p
            INNER JOIN citas ct ON ct.id = p.cita_id
            INNER JOIN cuentas pac ON pac.usuario = p.paciente_usuario
            INNER JOIN medicos m ON m.id = ct.medico_id
            INNER JOIN cuentas med_cta ON med_cta.usuario = m.usuario
            INNER JOIN especialidades e ON e.id = m.especialidad_id
            WHERE p.id = ?
            """,
            (rs, n) -> mapearPago(rs),
            pagoId
        );
        if (lista.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Comprobante de pago no encontrado.");
        }
        PagoDetalle detalle = lista.get(0);
        if (!esGestor && !detalle.pacienteUsuario().equals(usuario)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No tienes permisos para ver este comprobante.");
        }
        return detalle;
    }

    @Transactional
    public Map<String, Object> procesarPago(
            String usuarioSolicitante,
            boolean esGestor,
            Long citaId,
            String metodoRaw,
            String referencia) {
        if (citaId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Debes indicar la cita a pagar.");
        }
        String metodo = metodoRaw == null ? "" : metodoRaw.strip().toUpperCase(Locale.ROOT);
        if (!METODOS_VALIDOS.contains(metodo)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Método de pago inválido.");
        }

        List<CitaParaCobro> citas = db.query(
            "SELECT id, paciente_usuario, estado, estado_pago, monto FROM citas WHERE id = ?",
            (rs, n) -> new CitaParaCobro(
                rs.getLong("id"),
                rs.getString("paciente_usuario"),
                rs.getString("estado"),
                rs.getString("estado_pago"),
                rs.getBigDecimal("monto")
            ),
            citaId
        );
        if (citas.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cita no encontrada.");
        }
        CitaParaCobro cita = citas.get(0);
        if (!esGestor && !cita.pacienteUsuario().equals(usuarioSolicitante)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No puedes pagar una cita de otro paciente.");
        }
        if ("CANCELADA".equals(cita.estado())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No se puede pagar una cita cancelada.");
        }
        if ("PAGADO".equals(cita.estadoPago())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta cita ya fue pagada anteriormente.");
        }

        String codigoOperacion = "OP-" + LocalDate.now().format(FECHA_OP) + "-"
            + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);

        KeyHolder kh = new GeneratedKeyHolder();
        try {
            db.update(con -> {
                PreparedStatement ps = con.prepareStatement(
                    """
                    INSERT INTO pagos (cita_id, paciente_usuario, monto, metodo_pago, codigo_operacion, estado)
                    VALUES (?, ?, ?, ?, ?, 'PAGADO')
                    """,
                    new String[]{"id"}
                );
                ps.setLong(1, cita.id());
                ps.setString(2, cita.pacienteUsuario());
                ps.setBigDecimal(3, cita.monto());
                ps.setString(4, metodo);
                ps.setString(5, codigoOperacion);
                return ps;
            }, kh);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Cobro duplicado evitado: esta cita ya registra un pago procesado."
            );
        }

        db.update("UPDATE citas SET estado_pago = 'PAGADO' WHERE id = ?", cita.id());

        return Map.of(
            "id", kh.getKey().longValue(),
            "citaId", cita.id(),
            "monto", cita.monto(),
            "metodoPago", metodo,
            "codigoOperacion", codigoOperacion,
            "estado", "PAGADO"
        );
    }

    private static PagoDetalle mapearPago(ResultSet rs) throws SQLException {
        return new PagoDetalle(
            rs.getLong("id"),
            rs.getLong("cita_id"),
            rs.getString("paciente_usuario"),
            rs.getString("paciente_nombre"),
            rs.getString("medico_nombre"),
            rs.getString("especialidad"),
            rs.getString("consultorio"),
            rs.getDate("fecha_cita").toLocalDate().toString(),
            rs.getString("hora_cita"),
            rs.getString("motivo"),
            rs.getBigDecimal("monto"),
            rs.getString("metodo_pago"),
            rs.getString("codigo_operacion"),
            rs.getString("estado"),
            rs.getTimestamp("fecha_pago").toLocalDateTime().toString()
        );
    }
}
