package pe.rapidoc.auth;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class CuentaRepository {
    private final JdbcTemplate db;

    public CuentaRepository(JdbcTemplate db) {
        this.db = db;
    }

    public record CuentaAuth(String usuario, String claveHash, String rol) {}

    public Optional<CuentaAuth> buscarParaLogin(String entrada) {
        return db.query(
            "SELECT usuario, clave_hash, rol FROM cuentas WHERE usuario = ?",
            (fila, numero) -> new CuentaAuth(
                fila.getString("usuario"),
                fila.getString("clave_hash"),
                fila.getString("rol")
            ),
            normalizar(entrada)
        ).stream().findFirst();
    }

    public Map<String, String> buscarResumen(String usuario) {
        return db.queryForObject(
            "SELECT nombre, rol FROM cuentas WHERE usuario = ?",
            (fila, numero) -> Map.of(
                "usuario", usuario,
                "nombre", fila.getString("nombre"),
                "rol", fila.getString("rol")
            ),
            usuario
        );
    }

    public void insertar(String usuario, String nombre, String claveHash, String rol) {
        db.update(
            "INSERT INTO cuentas (usuario, nombre, clave_hash, rol) VALUES (?, ?, ?, ?)",
            usuario, nombre, claveHash, rol
        );
    }

    public List<Map<String, String>> listarTodas() {
        return db.query(
            "SELECT usuario, nombre, rol FROM cuentas ORDER BY rol ASC, usuario ASC",
            (fila, numero) -> Map.of(
                "usuario", fila.getString("usuario"),
                "nombre", fila.getString("nombre"),
                "rol", fila.getString("rol")
            )
        );
    }

    public boolean actualizarRol(String usuario, String rol) {
        int actualizados = db.update(
            "UPDATE cuentas SET rol = ? WHERE usuario = ?",
            rol, normalizar(usuario)
        );
        return actualizados > 0;
    }

    public void actualizarClaveYRol(String usuario, String claveHash, String rol) {
        db.update(
            "UPDATE cuentas SET clave_hash = ?, rol = ? WHERE usuario = ?",
            claveHash, rol, normalizar(usuario)
        );
    }

    public void actualizarClave(String usuario, String claveHash) {
        db.update(
            "UPDATE cuentas SET clave_hash = ? WHERE usuario = ?",
            claveHash, normalizar(usuario)
        );
    }

    public static String normalizar(String usuario) {
        return usuario == null ? "" : usuario.strip().toLowerCase(Locale.ROOT);
    }

    public static boolean usuarioValido(String usuario) {
        return usuario.matches("[a-z0-9._-]{3,40}");
    }

    public static boolean claveValida(String clave) {
        return clave != null && !clave.isBlank() && clave.length() >= 10
            && clave.getBytes(StandardCharsets.UTF_8).length <= 72;
    }
}
