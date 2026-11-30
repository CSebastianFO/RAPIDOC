package pe.rapidoc.security;

import java.util.Locale;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Service;
import pe.rapidoc.modulos.ModuloRepository;

@Service
public class PermisoService {
    private final ModuloRepository moduloRepository;

    public PermisoService(ModuloRepository moduloRepository) {
        this.moduloRepository = moduloRepository;
    }

    public boolean tienePermiso(Authentication auth, String codigoModulo) {
        if (auth == null || !auth.isAuthenticated() || codigoModulo == null || codigoModulo.isBlank()) {
            return false;
        }
        String rol = obtenerRol(auth);
        if (rol == null) {
            return false;
        }
        String codigo = codigoModulo.strip().toUpperCase(Locale.ROOT);
        return moduloRepository.consultarPermiso(rol, codigo)
            .map(p -> !(p.soloAdmin() && !"ADMINISTRADOR".equals(rol)) && p.habilitado())
            .orElse(false);
    }

    private String obtenerRol(Authentication auth) {
        for (GrantedAuthority authority : auth.getAuthorities()) {
            String value = authority.getAuthority();
            if (value != null && value.startsWith("ROLE_")) {
                return value.substring(5);
            }
        }
        return null;
    }
}
