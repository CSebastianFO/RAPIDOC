package pe.rapidoc.citas;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Repository
public class CitaRepository {
    private static final DateTimeFormatter HORA_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final Set<String> ESTADOS_MEDICO = Set.of("CONFIRMADA", "ATENDIDA", "CANCELADA");

    private final JdbcTemplate db;

    public CitaRepository(JdbcTemplate db) {
        this.db = db;
    }

    public record Especialidad(long id, String nombre, String descripcion) {}
    public record TurnoHorario(String horaInicio, String horaFin) {}
    public record BloqueHorario(String hora, boolean disponible) {}
    public record MedicoResumen(
        long id,
        String usuario,
        String nombre,
        long especialidadId,
        String especialidad,
        String cmp,
        String consultorio,
        BigDecimal tarifa,
        List<TurnoHorario> turnos,
        List<BloqueHorario> horarios
    ) {}
    public record CitaPaciente(
        long id,
        long medicoId,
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
    public record CitaAgenda(
        long id,
        String pacienteUsuario,
        String pacienteNombre,
        String fecha,
        String hora,
        String motivo,
        boolean urgencia,
        String estado,
        BigDecimal monto,
        String estadoPago
    ) {}

    public List<Especialidad> listarEspecialidades() {
        return db.query(
            "SELECT id, nombre, descripcion FROM especialidades ORDER BY nombre ASC",
            (rs, n) -> new Especialidad(
                rs.getLong("id"),
                rs.getString("nombre"),
                rs.getString("descripcion")
            )
        );
    }

    @Transactional
    public void registrarEspecialidadSiNoExiste(String nombre, String descripcion) {
        Integer count = db.queryForObject(
            "SELECT COUNT(*) FROM especialidades WHERE nombre = ?",
            Integer.class,
            nombre
        );
        if (count == null || count == 0) {
            db.update(
                "INSERT INTO especialidades (nombre, descripcion) VALUES (?, ?)",
                nombre, descripcion
            );
        }
    }

    @Transactional
    public void registrarMedicoSiNoExiste(
            String usuario,
            String especialidadNombre,
            String cmp,
            String consultorio,
            BigDecimal tarifa,
            List<TurnoHorario> turnos) {
        List<Long> existentes = db.queryForList(
            "SELECT id FROM medicos WHERE usuario = ?",
            Long.class,
            usuario
        );
        long medicoId;
        if (existentes.isEmpty()) {
            List<Long> espIds = db.queryForList(
                "SELECT id FROM especialidades WHERE nombre = ?",
                Long.class,
                especialidadNombre
            );
            long especialidadId = espIds.isEmpty()
                ? db.queryForObject("SELECT id FROM especialidades ORDER BY id ASC LIMIT 1", Long.class)
                : espIds.get(0);

            KeyHolder kh = new GeneratedKeyHolder();
            db.update(con -> {
                PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO medicos (usuario, especialidad_id, cmp, consultorio, tarifa) VALUES (?, ?, ?, ?, ?)",
                    new String[]{"id"}
                );
                ps.setString(1, usuario);
                ps.setLong(2, especialidadId);
                ps.setString(3, cmp);
                ps.setString(4, consultorio);
                ps.setBigDecimal(5, tarifa);
                return ps;
            }, kh);
            medicoId = kh.getKey().longValue();
        } else {
            medicoId = existentes.get(0);
        }

        Integer countHorarios = db.queryForObject(
            "SELECT COUNT(*) FROM horarios_medicos WHERE medico_id = ?",
            Integer.class,
            medicoId
        );
        if ((countHorarios == null || countHorarios == 0) && turnos != null) {
            for (TurnoHorario turno : turnos) {
                db.update(
                    "INSERT INTO horarios_medicos (medico_id, hora_inicio, hora_fin) VALUES (?, ?, ?)",
                    medicoId, turno.horaInicio(), turno.horaFin()
                );
            }
        }
    }

    public List<MedicoResumen> buscarMedicos(Long especialidadId, String especialidad, String q, LocalDate fecha) {
        LocalDate fechaConsulta = fecha != null ? fecha : LocalDate.now();
        StringBuilder sql = new StringBuilder("""
            SELECT m.id, m.usuario, c.nombre, m.especialidad_id, e.nombre AS especialidad,
                   m.cmp, m.consultorio, m.tarifa
            FROM medicos m
            INNER JOIN cuentas c ON c.usuario = m.usuario
            INNER JOIN especialidades e ON e.id = m.especialidad_id
            WHERE 1=1
            """);
        List<Object> params = new ArrayList<>();

        if (especialidadId != null) {
            sql.append(" AND m.especialidad_id = ?");
            params.add(especialidadId);
        }
        if (especialidad != null && !especialidad.isBlank()) {
            sql.append(" AND LOWER(TRIM(e.nombre)) = LOWER(TRIM(?))");
            params.add(especialidad.strip());
        }
        if (q != null && !q.isBlank()) {
            String patron = "%" + q.strip().toLowerCase(Locale.ROOT) + "%";
            sql.append(" AND (LOWER(c.nombre) LIKE ? OR LOWER(m.cmp) LIKE ? OR LOWER(e.nombre) LIKE ?)");
            params.add(patron);
            params.add(patron);
            params.add(patron);
        }
        sql.append(" ORDER BY c.nombre ASC");

        return db.query(
            sql.toString(),
            (rs, n) -> {
                long id = rs.getLong("id");
                List<TurnoHorario> turnos = listarTurnosMedico(id);
                List<String> horasGeneradas = generarIntervalos(turnos);
                Set<String> ocupadas = new HashSet<>(db.queryForList(
                    "SELECT hora FROM citas WHERE medico_id = ? AND fecha = ? AND estado <> 'CANCELADA'",
                    String.class,
                    id, Date.valueOf(fechaConsulta)
                ));
                List<BloqueHorario> bloques = horasGeneradas.stream()
                    .map(h -> new BloqueHorario(h, !ocupadas.contains(h)))
                    .toList();
                return new MedicoResumen(
                    id,
                    rs.getString("usuario"),
                    rs.getString("nombre"),
                    rs.getLong("especialidad_id"),
                    rs.getString("especialidad"),
                    rs.getString("cmp"),
                    rs.getString("consultorio"),
                    rs.getBigDecimal("tarifa"),
                    turnos,
                    bloques
                );
            },
            params.toArray()
        );
    }

    private List<TurnoHorario> listarTurnosMedico(long medicoId) {
        return db.query(
            "SELECT hora_inicio, hora_fin FROM horarios_medicos WHERE medico_id = ? ORDER BY hora_inicio ASC",
            (rs, n) -> new TurnoHorario(rs.getString("hora_inicio"), rs.getString("hora_fin")),
            medicoId
        );
    }

    private static List<String> generarIntervalos(List<TurnoHorario> turnos) {
        Set<String> horas = new LinkedHashSet<>();
        for (TurnoHorario t : turnos) {
            LocalTime actual = LocalTime.parse(t.horaInicio(), HORA_FMT);
            LocalTime fin = LocalTime.parse(t.horaFin(), HORA_FMT);
            while (actual.isBefore(fin)) {
                horas.add(actual.format(HORA_FMT));
                actual = actual.plusMinutes(30);
            }
        }
        return new ArrayList<>(horas);
    }

    public List<CitaPaciente> listarCitasPaciente(String pacienteUsuario) {
        return db.query(
            """
            SELECT ct.id, ct.medico_id, c.nombre AS medico_nombre, e.nombre AS especialidad,
                   m.consultorio, ct.fecha, ct.hora, ct.motivo, ct.urgencia, ct.estado,
                   ct.monto, ct.estado_pago
            FROM citas ct
            INNER JOIN medicos m ON m.id = ct.medico_id
            INNER JOIN cuentas c ON c.usuario = m.usuario
            INNER JOIN especialidades e ON e.id = m.especialidad_id
            WHERE ct.paciente_usuario = ?
            ORDER BY ct.fecha DESC, ct.hora DESC
            """,
            (rs, n) -> new CitaPaciente(
                rs.getLong("id"),
                rs.getLong("medico_id"),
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
            pacienteUsuario
        );
    }

    @Transactional
    public Map<String, Object> crearCita(
            String pacienteUsuario,
            Long medicoId,
            String fechaRaw,
            String horaRaw,
            String motivoRaw,
            boolean urgencia) {
        if (medicoId == null || fechaRaw == null || horaRaw == null || motivoRaw == null || motivoRaw.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Completa médico, fecha, hora y motivo.");
        }
        LocalDate fecha;
        try {
            fecha = LocalDate.parse(fechaRaw.strip());
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fecha inválida (usa formato YYYY-MM-DD).");
        }
        if (fecha.isBefore(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No puedes reservar citas en fechas pasadas.");
        }
        String hora = horaRaw.strip();
        String motivo = motivoRaw.strip();
        if (motivo.length() > 250) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El motivo no debe exceder 250 caracteres.");
        }

        List<BigDecimal> tarifas = db.queryForList(
            "SELECT tarifa FROM medicos WHERE id = ?",
            BigDecimal.class,
            medicoId
        );
        if (tarifas.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Médico no encontrado.");
        }
        BigDecimal monto = tarifas.get(0);

        List<String> horasPermitidas = generarIntervalos(listarTurnosMedico(medicoId));
        if (!horasPermitidas.contains(hora)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Horario fuera del turno de atención del médico.");
        }

        Integer activas = db.queryForObject(
            "SELECT COUNT(*) FROM citas WHERE medico_id = ? AND fecha = ? AND hora = ? AND estado <> 'CANCELADA'",
            Integer.class,
            medicoId, Date.valueOf(fecha), hora
        );
        if (activas != null && activas > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El horario seleccionado ya no está disponible.");
        }

        Integer citasPaciente = db.queryForObject(
            "SELECT COUNT(*) FROM citas WHERE paciente_usuario = ? AND fecha = ? AND hora = ? AND estado <> 'CANCELADA'",
            Integer.class,
            pacienteUsuario, Date.valueOf(fecha), hora
        );
        if (citasPaciente != null && citasPaciente > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya tienes una cita programada en ese horario.");
        }

        KeyHolder kh = new GeneratedKeyHolder();
        try {
            db.update(con -> {
                PreparedStatement ps = con.prepareStatement(
                    """
                    INSERT INTO citas (paciente_usuario, medico_id, fecha, hora, motivo, urgencia, estado, monto, estado_pago)
                    VALUES (?, ?, ?, ?, ?, ?, 'PENDIENTE', ?, 'PENDIENTE')
                    """,
                    new String[]{"id"}
                );
                ps.setString(1, pacienteUsuario);
                ps.setLong(2, medicoId);
                ps.setDate(3, Date.valueOf(fecha));
                ps.setString(4, hora);
                ps.setString(5, motivo);
                ps.setBoolean(6, urgencia);
                ps.setBigDecimal(7, monto);
                return ps;
            }, kh);
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El horario seleccionado ya no está disponible.");
        }

        return Map.of(
            "id", kh.getKey().longValue(),
            "medicoId", medicoId,
            "fecha", fecha.toString(),
            "hora", hora,
            "motivo", motivo,
            "urgencia", urgencia,
            "estado", "PENDIENTE",
            "monto", monto,
            "estadoPago", "PENDIENTE"
        );
    }

    @Transactional
    public Map<String, Object> cancelarCitaPaciente(long citaId, String pacienteUsuario) {
        List<String> estados = db.queryForList(
            "SELECT estado FROM citas WHERE id = ? AND paciente_usuario = ?",
            String.class,
            citaId, pacienteUsuario
        );
        if (estados.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cita no encontrada.");
        }
        String estadoActual = estados.get(0);
        if (!"PENDIENTE".equals(estadoActual) && !"CONFIRMADA".equals(estadoActual)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Solo puedes cancelar citas pendientes o confirmadas.");
        }
        db.update("UPDATE citas SET estado = 'CANCELADA' WHERE id = ?", citaId);
        return Map.of("id", citaId, "estado", "CANCELADA");
    }

    public List<CitaAgenda> listarAgendaMedico(String medicoUsuario, LocalDate fecha) {
        if (fecha != null) {
            return db.query(
                """
                SELECT ct.id, ct.paciente_usuario, p.nombre AS paciente_nombre,
                       ct.fecha, ct.hora, ct.motivo, ct.urgencia, ct.estado, ct.monto, ct.estado_pago
                FROM citas ct
                INNER JOIN medicos m ON m.id = ct.medico_id
                INNER JOIN cuentas p ON p.usuario = ct.paciente_usuario
                WHERE m.usuario = ? AND ct.fecha = ?
                ORDER BY ct.urgencia DESC, ct.fecha ASC, ct.hora ASC
                """,
                (rs, n) -> mapearCitaAgenda(rs),
                medicoUsuario, Date.valueOf(fecha)
            );
        }
        return db.query(
            """
            SELECT ct.id, ct.paciente_usuario, p.nombre AS paciente_nombre,
                   ct.fecha, ct.hora, ct.motivo, ct.urgencia, ct.estado, ct.monto, ct.estado_pago
            FROM citas ct
            INNER JOIN medicos m ON m.id = ct.medico_id
            INNER JOIN cuentas p ON p.usuario = ct.paciente_usuario
            WHERE m.usuario = ?
            ORDER BY ct.urgencia DESC, ct.fecha ASC, ct.hora ASC
            """,
            (rs, n) -> mapearCitaAgenda(rs),
            medicoUsuario
        );
    }

    private static CitaAgenda mapearCitaAgenda(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new CitaAgenda(
            rs.getLong("id"),
            rs.getString("paciente_usuario"),
            rs.getString("paciente_nombre"),
            rs.getDate("fecha").toLocalDate().toString(),
            rs.getString("hora"),
            rs.getString("motivo"),
            rs.getBoolean("urgencia"),
            rs.getString("estado"),
            rs.getBigDecimal("monto"),
            rs.getString("estado_pago")
        );
    }

    @Transactional
    public Map<String, Object> actualizarEstadoCita(long citaId, String medicoUsuario, String estadoRaw) {
        String estado = estadoRaw == null ? "" : estadoRaw.strip().toUpperCase(Locale.ROOT);
        if (!ESTADOS_MEDICO.contains(estado)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Estado de cita inválido.");
        }
        Optional<Long> encontrada = db.queryForList(
            """
            SELECT ct.id
            FROM citas ct
            INNER JOIN medicos m ON m.id = ct.medico_id
            WHERE ct.id = ? AND m.usuario = ?
            """,
            Long.class,
            citaId, medicoUsuario
        ).stream().findFirst();

        if (encontrada.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cita no encontrada para este médico.");
        }

        db.update("UPDATE citas SET estado = ? WHERE id = ?", estado, citaId);
        return Map.of("id", citaId, "estado", estado);
    }
}
