package pe.rapidoc.config;

import java.nio.charset.StandardCharsets;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import pe.rapidoc.auth.CuentaRepository;

@Configuration
public class SecurityConfig {
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12) {
            @Override
            public boolean matches(CharSequence clave, String hash) {
                return clave != null && !clave.toString().isBlank()
                    && clave.toString().getBytes(StandardCharsets.UTF_8).length <= 72
                    && super.matches(clave, hash);
            }
        };
    }

    @Bean
    UserDetailsService cuentas(CuentaRepository cuentaRepository) {
        return entrada -> cuentaRepository.buscarParaLogin(entrada)
            .map(cuenta -> User.withUsername(cuenta.usuario())
                .password(cuenta.claveHash())
                .roles(cuenta.rol())
                .build())
            .orElseThrow(() -> new UsernameNotFoundException("Cuenta desconocida"));
    }

    @Bean
    SecurityFilterChain seguridad(HttpSecurity http) throws Exception {
        return http
            .authorizeHttpRequests(reglas -> reglas
                .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll()
                .requestMatchers(HttpMethod.GET, "/", "/index.html", "/assets/**", "/api/csrf").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/registro", "/api/login").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/medico").hasRole("MEDICO")
                .requestMatchers(HttpMethod.GET, "/api/citas/agenda").hasRole("MEDICO")
                .requestMatchers(HttpMethod.PATCH, "/api/citas/*/estado").hasRole("MEDICO")
                .requestMatchers(HttpMethod.GET, "/api/citas/mias").hasRole("PACIENTE")
                .requestMatchers(HttpMethod.POST, "/api/citas").hasRole("PACIENTE")
                .requestMatchers(HttpMethod.PATCH, "/api/citas/*/cancelar").hasRole("PACIENTE")
                .requestMatchers(HttpMethod.GET, "/api/pagos/pendientes").hasRole("PACIENTE")
                .requestMatchers(HttpMethod.GET, "/api/pagos/historial", "/api/pagos/*/comprobante").hasAnyRole("PACIENTE", "ASISTENTE", "ADMINISTRADOR")
                .requestMatchers(HttpMethod.POST, "/api/pagos").hasAnyRole("PACIENTE", "ASISTENTE", "ADMINISTRADOR")
                .requestMatchers(HttpMethod.POST, "/api/historia-clinica").hasRole("MEDICO")
                .requestMatchers(HttpMethod.GET, "/api/historia-clinica/mia").hasRole("PACIENTE")
                .requestMatchers(HttpMethod.GET, "/api/historia-clinica/paciente/*").hasAnyRole("MEDICO", "ADMINISTRADOR")
                .requestMatchers(HttpMethod.GET, "/api/reportes/**").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/inicio/resumen").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/perfil").authenticated()
                .requestMatchers(HttpMethod.PATCH, "/api/perfil/clave").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/recepcion/citas").hasAnyRole("ASISTENTE", "ADMINISTRADOR")
                .requestMatchers(HttpMethod.PATCH, "/api/recepcion/citas/*/confirmar").hasAnyRole("ASISTENTE", "ADMINISTRADOR")
                .requestMatchers(HttpMethod.GET, "/api/especialidades", "/api/medicos").authenticated()
                .requestMatchers("/api/admin/**").hasRole("ADMINISTRADOR")
                .requestMatchers(HttpMethod.GET, "/api/sesion").authenticated()
                .requestMatchers("/api/modulos/**").authenticated()
                .anyRequest().denyAll())
            .requestCache(cache -> cache.disable())
            .exceptionHandling(errores -> errores
                .authenticationEntryPoint((req, res, e) -> respuesta(res, 401, "Inicia sesión para continuar."))
                .accessDeniedHandler((req, res, e) -> respuesta(res, 403, "Acceso denegado.")))
            .formLogin(login -> login
                .loginPage("/").loginProcessingUrl("/api/login")
                .usernameParameter("usuario").passwordParameter("clave")
                .successHandler((req, res, auth) -> res.setStatus(204))
                .failureHandler((req, res, e) -> {
                    String usuario = req.getParameter("usuario");
                    String clave = req.getParameter("clave");
                    if (usuario == null || usuario.isBlank() || clave == null || clave.isBlank()) {
                        respuesta(res, 400, "Completa el usuario y la contraseña.");
                    } else {
                        respuesta(res, 401, "Usuario o contraseña incorrectos.");
                    }
                }))
            .logout(logout -> logout.logoutUrl("/api/salir")
                .deleteCookies("JSESSIONID")
                .logoutSuccessHandler((req, res, auth) -> res.setStatus(204)))
            .build();
    }

    private static void respuesta(jakarta.servlet.http.HttpServletResponse res, int status, String mensaje)
            throws java.io.IOException {
        res.setStatus(status);
        res.setContentType("application/json;charset=UTF-8");
        res.getWriter().write("{\"mensaje\":\"" + mensaje + "\"}");
    }
}
