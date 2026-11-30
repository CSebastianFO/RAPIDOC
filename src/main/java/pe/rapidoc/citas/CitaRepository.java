package pe.rapidoc.citas;

import java.sql.Date;
import java.sql.PreparedStatement;
import java.time.LocalDate;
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
    private static final List<String> HORAS_DEFECTO = List.of("09:00", "09:30", "10:00", "10:30", "11:00", "11:30");
    private static final Set<String> URGENCIAS_VALIDAS = Set.of("NORMAL", "PREFERENTE", "URGENTE");
    private static final Set<String> ESTADOS_ACTUALIZABLES = Set.of("CONFIRMADA", "ATENDIDA", "CANCELADA");

    private final JdbcTemplate db;

    public CitaRepository(JdbcTemplate db) {
        this.db = db;
    }

    public record Especialidad(long id, String nombre) {}
    public record Horario(int diaSemana, String hora) {}
    public record MedicoResumen(long id, String usuario, String nombre, long especialidadId, String especialidad, String consultorio, List<Horario> horarios) {}
    public record CitaPaciente(long id, long medicoId, String medicoNombre, String especialidad, String consultorio, String fecha, String hora, String motivo, String urgencia, String estado) {}
    public record CitaAgenda(long id, String pacienteUsuario, String pacienteNombre, String fecha, String hora, String motivo, String urgencia, String estado) {}

    public List<Especialidad> listarEspecialidades() {
        return db.query(
            "SELECT id, nombre FROM especialidades ORDER BY nombre ASC",
            (rs, n) -> new Especialidad(rs.getLong("id"), rs.getString("nombre"))
        );
    }

    @Transactional
    public void registrarMedicoSiNoExiste(String usuario, String especialidadNombre, String consultorio) {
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
                    "INSERT INTO medicos (usuario, especialidad_id, consultorio) VALUES (?, ?, ?)",
                    new String[]{"id"}
                );
                ps.setString(1, usuario);
                ps.setLong(2, especialidadId);
                ps.setString(3, consultorio);
                return ps;
            }, kh);
            medicoId = kh.getKey().longValue();
        } else {
            medicoId = existentes.get(0);
        }

        for (int dia = 1; dia <= 5; dia++) {
            for (String hora : HORAS_DEFECTO) {
                Integer count = db.queryForObject(
                    "SELECT COUNT(*) FROM horarios_medicos WHERE medico_id = ? AND dia_semana = ? AND hora = ?",
                    Integer.class,
                    medicoId, dia, hora
                );
                if (count == null || count == 0) {
                    db.update(
                        "INSERT INTO horarios_medicos (medico_id, dia_semana, hora) VALUES (?, ?, ?)",
                        medicoId, dia, hora
                    );
                }
            }
        }
    }

    public List<MedicoResumen> buscarMedicos(Long especialidadId, String q) {
        String filtro = q == null ? "" : q.strip().toLowerCase(Locale.ROOT);
        String sql = """
            SELECT m.id, m.usuario, c.nombre, m.especialidad_id, e.nombre AS especialidad, m.consultorio
            FROM medicos m
            INNER JOIN cuentas c ON c.usuario = m.usuario
            INNER JOIN especialidades e ON e.id = m.especialidad_id
            WHERE (? IS NULL OR m.especialidad_id = ?)
              AND (? = '' OR LOWER(c.nombre) LIKE ? OR LOWER(e.nombre) LIKE ?)
            ORDER BY c.nombre ASC
            """;
        String patron = "%" + filtro + "%";
        return db.query(
            sql,
            (rs, n) -> {
                long id = rs.getLong("id");
                return new MedicoResumen(
                    id,
                    rs.getString("usuario"),
                    rs.getString("nombre"),
                    rs.getLong("especialidad_id"),
                    rs.getString("especialidad"),
                    rs.getString("consultorio"),
                    listarHorariosMedico(id)
                );
            },
            especialidadId, especialidadId, filtro, patron, patron
        );
    }

    private List<Horario> listarHorariosMedico(long medicoId) {
        return db.query(
            "SELECT dia_semana, hora FROM horarios_medicos WHERE medico_id = ? ORDER BY dia_semana ASC, hora ASC",
            (rs, n) -> new Horario(rs.getInt("dia_semana"), rs.getString("hora")),
            medicoId
        );
    }

    public List<CitaPaciente> listarCitasPaciente(String pacienteUsuario) {
        return db.query(
            """
            SELECT ct.id, ct.medico_id, c.nombre AS medico_nombre, e.nombre AS especialidad,
                   m.consultorio, ct.fecha, ct.hora, ct.motivo, ct.urgencia, ct.estado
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
                rs.getString("urgencia"),
                rs.getString("estado")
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
            String urgenciaRaw) {
        if (medicoId == null || fechaRaw == null || horaRaw == null || motivoRaw == null || motivoRaw.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Completa médico, fecha, hora y motivo.");
        }
        LocalDate fecha;
        try {
            fecha = LocalDate.parse(fechaRaw.strip());
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fecha inválida (usa formato YYYY-MM-DD).");
        }
        String hora = horaRaw.strip();
        String motivo = motivoRaw.strip();
        if (motivo.length() > 255) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El motivo no debe exceder 255 caracteres.");
        }
        String urgencia = (urgenciaRaw == null || urgenciaRaw.isBlank())
            ? "NORMAL"
            : urgenciaRaw.strip().toUpperCase(Locale.ROOT);
        if (!URGENCIAS_VALIDAS.contains(urgencia)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nivel de urgencia inválido.");
        }

        Integer medCount = db.queryForObject("SELECT COUNT(*) FROM medicos WHERE id = ?", Integer.class, medicoId);
        if (medCount == null || medCount == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Médico no encontrado.");
        }

        int diaSemana = fecha.getDayOfWeek().getValue();
        Integer horarioCount = db.queryForObject(
            "SELECT COUNT(*) FROM horarios_medicos WHERE medico_id = ? AND dia_semana = ? AND hora = ?",
            Integer.class,
            medicoId, diaSemana, hora
        );
        if (horarioCount == null || horarioCount == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El médico no atiende en ese día u horario.");
        }

        KeyHolder kh = new GeneratedKeyHolder();
        try {
            db.update(con -> {
                PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO citas (paciente_usuario, medico_id, fecha, hora, motivo, urgencia, estado) VALUES (?, ?, ?, ?, ?, ?, 'PROGRAMADA')",
                    new String[]{"id"}
                );
                ps.setString(1, pacienteUsuario);
                ps.setLong(2, medicoId);
                ps.setDate(3, Date.valueOf(fecha));
                ps.setString(4, hora);
                ps.setString(5, motivo);
                ps.setString(6, urgencia);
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
            "estado", "PROGRAMADA"
        );
    }

    public List<CitaAgenda> listarAgendaMedico(String medicoUsuario) {
        return db.query(
            """
            SELECT ct.id, ct.paciente_usuario, p.nombre AS paciente_nombre,
                   ct.fecha, ct.hora, ct.motivo, ct.urgencia, ct.estado
            FROM citas ct
            INNER JOIN medicos m ON m.id = ct.medico_id
            INNER JOIN cuentas p ON p.usuario = ct.paciente_usuario
            WHERE m.usuario = ?
            ORDER BY ct.fecha ASC,
                     CASE ct.urgencia WHEN 'URGENTE' THEN 1 WHEN 'PREFERENTE' THEN 2 ELSE 3 END,
                     ct.hora ASC
            """,
            (rs, n) -> new CitaAgenda(
                rs.getLong("id"),
                rs.getString("paciente_usuario"),
                rs.getString("paciente_nombre"),
                rs.getDate("fecha").toLocalDate().toString(),
                rs.getString("hora"),
                rs.getString("motivo"),
                rs.getString("urgencia"),
                rs.getString("estado")
            ),
            medicoUsuario
        );
    }

    @Transactional
    public Map<String, Object> actualizarEstadoCita(long citaId, String medicoUsuario, String estadoRaw) {
        String estado = estadoRaw == null ? "" : estadoRaw.strip().toUpperCase(Locale.ROOT);
        if (!ESTADOS_ACTUALIZABLES.contains(estado)) {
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
