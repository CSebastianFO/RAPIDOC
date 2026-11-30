package pe.rapidoc.modulos;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ModuloRepository {
    private final JdbcTemplate db;

    public ModuloRepository(JdbcTemplate db) {
        this.db = db;
    }

    public record Modulo(String codigo, String nombre, String icono, int orden) {}
    public record ModuloDetalle(String codigo, String nombre, String icono, int orden, boolean soloAdmin) {}
    public record PermisoModulo(boolean soloAdmin, boolean habilitado) {}

    public void registrarModuloSiNoExiste(String codigo, String nombre, String icono, int orden, boolean soloAdmin) {
        Integer cantidad = db.queryForObject(
            "SELECT COUNT(*) FROM modulos WHERE codigo = ?",
            Integer.class,
            codigo
        );
        if (cantidad == null || cantidad == 0) {
            db.update(
                "INSERT INTO modulos (codigo, nombre, icono, orden, solo_admin) VALUES (?, ?, ?, ?, ?)",
                codigo, nombre, icono, orden, soloAdmin
            );
        }
    }

    public void registrarPermisoSiNoExiste(String rol, String moduloCodigo, boolean habilitado) {
        Integer cantidad = db.queryForObject(
            "SELECT COUNT(*) FROM rol_modulos WHERE rol = ? AND modulo_codigo = ?",
            Integer.class,
            rol, moduloCodigo
        );
        if (cantidad == null || cantidad == 0) {
            db.update(
                "INSERT INTO rol_modulos (rol, modulo_codigo, habilitado) VALUES (?, ?, ?)",
                rol, moduloCodigo, habilitado
            );
        }
    }

    public List<Modulo> listarHabilitadosPorRol(String rol) {
        return db.query(
            """
            SELECT m.codigo, m.nombre, m.icono, m.orden
            FROM modulos m
            INNER JOIN rol_modulos rm ON rm.modulo_codigo = m.codigo
            WHERE rm.rol = ? AND rm.habilitado = TRUE
            ORDER BY m.orden ASC
            """,
            (fila, numero) -> new Modulo(
                fila.getString("codigo"),
                fila.getString("nombre"),
                fila.getString("icono"),
                fila.getInt("orden")
            ),
            rol
        );
    }

    public List<ModuloDetalle> listarTodos() {
        return db.query(
            "SELECT codigo, nombre, icono, orden, solo_admin FROM modulos ORDER BY orden ASC",
            (fila, numero) -> new ModuloDetalle(
                fila.getString("codigo"),
                fila.getString("nombre"),
                fila.getString("icono"),
                fila.getInt("orden"),
                fila.getBoolean("solo_admin")
            )
        );
    }

    public Optional<ModuloDetalle> buscarPorCodigo(String codigo) {
        return db.query(
            "SELECT codigo, nombre, icono, orden, solo_admin FROM modulos WHERE codigo = ?",
            (fila, numero) -> new ModuloDetalle(
                fila.getString("codigo"),
                fila.getString("nombre"),
                fila.getString("icono"),
                fila.getInt("orden"),
                fila.getBoolean("solo_admin")
            ),
            codigo
        ).stream().findFirst();
    }

    public Optional<PermisoModulo> consultarPermiso(String rol, String codigoModulo) {
        return db.query(
            """
            SELECT m.solo_admin, COALESCE(rm.habilitado, FALSE) AS habilitado
            FROM modulos m
            LEFT JOIN rol_modulos rm ON rm.modulo_codigo = m.codigo AND rm.rol = ?
            WHERE m.codigo = ?
            """,
            (fila, numero) -> new PermisoModulo(
                fila.getBoolean("solo_admin"),
                fila.getBoolean("habilitado")
            ),
            rol, codigoModulo
        ).stream().findFirst();
    }

    public void guardarPermiso(String rol, String moduloCodigo, boolean habilitado) {
        int actualizados = db.update(
            "UPDATE rol_modulos SET habilitado = ? WHERE rol = ? AND modulo_codigo = ?",
            habilitado, rol, moduloCodigo
        );
        if (actualizados == 0) {
            db.update(
                "INSERT INTO rol_modulos (rol, modulo_codigo, habilitado) VALUES (?, ?, ?)",
                rol, moduloCodigo, habilitado
            );
        }
    }

    public List<String> listarCodigosHabilitadosPorRol(String rol) {
        return db.queryForList(
            """
            SELECT m.codigo
            FROM modulos m
            INNER JOIN rol_modulos rm ON rm.modulo_codigo = m.codigo
            WHERE rm.rol = ? AND rm.habilitado = TRUE
            ORDER BY m.orden ASC
            """,
            String.class,
            rol
        );
    }

    public Set<String> codigosExistentes() {
        return Set.copyOf(db.queryForList("SELECT codigo FROM modulos", String.class));
    }
}
