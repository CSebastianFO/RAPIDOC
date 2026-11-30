package pe.rapidoc.medicos;

import java.math.BigDecimal;
import java.sql.PreparedStatement;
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
public class MedicoAdminRepository {
    private final JdbcTemplate db;

    public MedicoAdminRepository(JdbcTemplate db) {
        this.db = db;
    }

    public record EspecialidadItem(long id, String nombre, String descripcion) {}
    public record MedicoAdminItem(
        long id,
        String usuario,
        String nombre,
        long especialidadId,
        String especialidad,
        String cmp,
        String consultorio,
        BigDecimal tarifa
    ) {}
    public record CuentaMedicoDisponible(String usuario, String nombre) {}

    public List<EspecialidadItem> listarEspecialidades() {
        return db.query(
            "SELECT id, nombre, descripcion FROM especialidades ORDER BY nombre ASC",
            (rs, n) -> new EspecialidadItem(
                rs.getLong("id"),
                rs.getString("nombre"),
                rs.getString("descripcion")
            )
        );
    }

    @Transactional
    public EspecialidadItem crearEspecialidad(String nombreRaw, String descripcionRaw) {
        String nombre = nombreRaw == null ? "" : nombreRaw.strip();
        String descripcion = descripcionRaw == null ? "" : descripcionRaw.strip();
        if (nombre.isBlank() || nombre.length() > 80 || descripcion.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nombre o descripción de especialidad inválido.");
        }
        KeyHolder kh = new GeneratedKeyHolder();
        try {
            db.update(con -> {
                PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO especialidades (nombre, descripcion) VALUES (?, ?)",
                    new String[]{"id"}
                );
                ps.setString(1, nombre);
                ps.setString(2, descripcion);
                return ps;
            }, kh);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La especialidad ya existe.");
        }
        return new EspecialidadItem(kh.getKey().longValue(), nombre, descripcion);
    }

    public List<MedicoAdminItem> listarMedicos() {
        return db.query(
            """
            SELECT m.id, m.usuario, c.nombre, m.especialidad_id, e.nombre AS especialidad,
                   m.cmp, m.consultorio, m.tarifa
            FROM medicos m
            INNER JOIN cuentas c ON c.usuario = m.usuario
            INNER JOIN especialidades e ON e.id = m.especialidad_id
            ORDER BY c.nombre ASC
            """,
            (rs, n) -> new MedicoAdminItem(
                rs.getLong("id"),
                rs.getString("usuario"),
                rs.getString("nombre"),
                rs.getLong("especialidad_id"),
                rs.getString("especialidad"),
                rs.getString("cmp"),
                rs.getString("consultorio"),
                rs.getBigDecimal("tarifa")
            )
        );
    }

    public List<CuentaMedicoDisponible> listarCuentasMedicoDisponibles() {
        return db.query(
            """
            SELECT c.usuario, c.nombre
            FROM cuentas c
            LEFT JOIN medicos m ON m.usuario = c.usuario
            WHERE c.rol = 'MEDICO' AND m.id IS NULL
            ORDER BY c.nombre ASC
            """,
            (rs, n) -> new CuentaMedicoDisponible(rs.getString("usuario"), rs.getString("nombre"))
        );
    }

    @Transactional
    public Map<String, Object> crearPerfilMedico(
            String usuarioRaw,
            Long especialidadId,
            String cmpRaw,
            String consultorioRaw,
            BigDecimal tarifa) {
        String usuario = CuentaRepository.normalizar(usuarioRaw);
        String cmp = cmpRaw == null ? "" : cmpRaw.strip();
        String consultorio = consultorioRaw == null ? "" : consultorioRaw.strip();
        if (usuario.isBlank() || especialidadId == null || cmp.isBlank() || cmp.length() > 20
                || consultorio.isBlank() || consultorio.length() > 40
                || tarifa == null || tarifa.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Datos del perfil médico inválidos.");
        }

        List<String> roles = db.queryForList("SELECT rol FROM cuentas WHERE usuario = ?", String.class, usuario);
        if (roles.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cuenta no encontrada.");
        }
        if (!"MEDICO".equals(roles.get(0))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La cuenta seleccionada no tiene rol MEDICO.");
        }

        Integer espCount = db.queryForObject("SELECT COUNT(*) FROM especialidades WHERE id = ?", Integer.class, especialidadId);
        if (espCount == null || espCount == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Especialidad no encontrada.");
        }

        KeyHolder kh = new GeneratedKeyHolder();
        try {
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
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El médico o código CMP ya está registrado.");
        }

        long medicoId = kh.getKey().longValue();
        db.update("INSERT INTO horarios_medicos (medico_id, hora_inicio, hora_fin) VALUES (?, '08:00', '12:00')", medicoId);
        db.update("INSERT INTO horarios_medicos (medico_id, hora_inicio, hora_fin) VALUES (?, '14:00', '18:00')", medicoId);

        return Map.of(
            "id", medicoId,
            "usuario", usuario,
            "especialidadId", especialidadId,
            "cmp", cmp,
            "consultorio", consultorio,
            "tarifa", tarifa
        );
    }

    @Transactional
    public Map<String, Object> actualizarMedico(
            long id,
            Long especialidadId,
            String consultorioRaw,
            BigDecimal tarifa) {
        String consultorio = consultorioRaw == null ? "" : consultorioRaw.strip();
        if (especialidadId == null || consultorio.isBlank() || consultorio.length() > 40
                || tarifa == null || tarifa.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Consultorio, especialidad o tarifa inválidos.");
        }
        int actualizados = db.update(
            "UPDATE medicos SET especialidad_id = ?, consultorio = ?, tarifa = ? WHERE id = ?",
            especialidadId, consultorio, tarifa, id
        );
        if (actualizados == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Médico no encontrado.");
        }
        return Map.of(
            "id", id,
            "especialidadId", especialidadId,
            "consultorio", consultorio,
            "tarifa", tarifa
        );
    }
}
