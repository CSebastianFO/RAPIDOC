package pe.rapidoc.historia;

import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import pe.rapidoc.auth.CuentaRepository;

@Repository
public class HistoriaClinicaRepository {
    private final JdbcTemplate db;

    public HistoriaClinicaRepository(JdbcTemplate db) {
        this.db = db;
    }

    public record AtencionDetalle(
        long id,
        long citaId,
        String pacienteUsuario,
        String pacienteNombre,
        String fechaCita,
        String horaCita,
        String medicoNombre,
        String especialidad,
        String diagnostico,
        String tratamiento,
        String receta,
        String observaciones,
        String fechaRegistro
    ) {}

    private record CitaParaAtencion(
        long id,
        String pacienteUsuario,
        long medicoId,
        String medicoUsuario,
        String estado
    ) {}

    @Transactional
    public Map<String, Object> registrarAtencion(
            String medicoUsuario,
            Long citaId,
            String diagnosticoRaw,
            String tratamientoRaw,
            String recetaRaw,
            String observacionesRaw) {
        if (citaId == null || diagnosticoRaw == null || diagnosticoRaw.isBlank()
                || tratamientoRaw == null || tratamientoRaw.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Completa cita, diagnóstico y tratamiento.");
        }
        String diagnostico = diagnosticoRaw.strip();
        String tratamiento = tratamientoRaw.strip();
        String receta = recetaRaw == null ? "" : recetaRaw.strip();
        String observaciones = observacionesRaw == null ? "" : observacionesRaw.strip();

        if (diagnostico.length() > 500 || tratamiento.length() > 500
                || receta.length() > 1000 || observaciones.length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Uno o más campos exceden la longitud permitida.");
        }

        List<CitaParaAtencion> citas = db.query(
            """
            SELECT ct.id, ct.paciente_usuario, ct.medico_id, m.usuario AS medico_usuario, ct.estado
            FROM citas ct
            INNER JOIN medicos m ON m.id = ct.medico_id
            WHERE ct.id = ?
            """,
            (rs, n) -> new CitaParaAtencion(
                rs.getLong("id"),
                rs.getString("paciente_usuario"),
                rs.getLong("medico_id"),
                rs.getString("medico_usuario"),
                rs.getString("estado")
            ),
            citaId
        );
        if (citas.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cita no encontrada.");
        }
        CitaParaAtencion cita = citas.get(0);
        if (!cita.medicoUsuario().equals(medicoUsuario)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Esta cita pertenece a otro médico.");
        }
        if ("CANCELADA".equals(cita.estado())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No se puede registrar atención en una cita cancelada.");
        }

        Integer existentes = db.queryForObject(
            "SELECT COUNT(*) FROM atenciones_clinicas WHERE cita_id = ?",
            Integer.class,
            citaId
        );
        if (existentes != null && existentes > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta cita ya tiene una atención clínica registrada.");
        }

        KeyHolder kh = new GeneratedKeyHolder();
        try {
            db.update(con -> {
                PreparedStatement ps = con.prepareStatement(
                    """
                    INSERT INTO atenciones_clinicas
                    (cita_id, paciente_usuario, medico_id, diagnostico, tratamiento, receta, observaciones)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    new String[]{"id"}
                );
                ps.setLong(1, cita.id());
                ps.setString(2, cita.pacienteUsuario());
                ps.setLong(3, cita.medicoId());
                ps.setString(4, diagnostico);
                ps.setString(5, tratamiento);
                ps.setString(6, receta);
                ps.setString(7, observaciones);
                return ps;
            }, kh);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta cita ya tiene una atención clínica registrada.");
        }

        db.update("UPDATE citas SET estado = 'ATENDIDA' WHERE id = ?", cita.id());

        return Map.of(
            "id", kh.getKey().longValue(),
            "citaId", cita.id(),
            "pacienteUsuario", cita.pacienteUsuario(),
            "diagnostico", diagnostico,
            "tratamiento", tratamiento,
            "receta", receta,
            "observaciones", observaciones,
            "estadoCita", "ATENDIDA"
        );
    }

    public List<AtencionDetalle> listarPorPaciente(String pacienteUsuario) {
        String usuario = CuentaRepository.normalizar(pacienteUsuario);
        return db.query(
            """
            SELECT ac.id, ac.cita_id, ac.paciente_usuario, pac.nombre AS paciente_nombre,
                   ct.fecha AS fecha_cita, ct.hora AS hora_cita,
                   med_cta.nombre AS medico_nombre, e.nombre AS especialidad,
                   ac.diagnostico, ac.tratamiento, ac.receta, ac.observaciones, ac.fecha_registro
            FROM atenciones_clinicas ac
            INNER JOIN citas ct ON ct.id = ac.cita_id
            INNER JOIN cuentas pac ON pac.usuario = ac.paciente_usuario
            INNER JOIN medicos m ON m.id = ac.medico_id
            INNER JOIN cuentas med_cta ON med_cta.usuario = m.usuario
            INNER JOIN especialidades e ON e.id = m.especialidad_id
            WHERE ac.paciente_usuario = ?
            ORDER BY ac.fecha_registro DESC, ac.id DESC
            """,
            (rs, n) -> mapearAtencion(rs),
            usuario
        );
    }

    private static AtencionDetalle mapearAtencion(ResultSet rs) throws SQLException {
        return new AtencionDetalle(
            rs.getLong("id"),
            rs.getLong("cita_id"),
            rs.getString("paciente_usuario"),
            rs.getString("paciente_nombre"),
            rs.getDate("fecha_cita").toLocalDate().toString(),
            rs.getString("hora_cita"),
            rs.getString("medico_nombre"),
            rs.getString("especialidad"),
            rs.getString("diagnostico"),
            rs.getString("tratamiento"),
            rs.getString("receta"),
            rs.getString("observaciones"),
            rs.getTimestamp("fecha_registro").toLocalDateTime().toString()
        );
    }
}
