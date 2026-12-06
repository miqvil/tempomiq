# Seguridad y publicación de TempoMiq (0.6.1)

Registro multiusuario con Google: cada UID solo puede acceder a sus documentos. No se limita el registro a una lista de correos. El código web y la configuración pública de Firebase no son secretos.

## Despliegue seguro (sin facturación)

1. Antes de cambiar la producción, exportar una copia JSON desde Datos y comprobar que la sincronización ha terminado.
2. En Firebase Console → Firestore Database → Rules, guardar una copia de las reglas activas. Comparar con firestore.rules y probar las propuestas con Rules Playground o el emulador. No publicar reglas si los documentos históricos tienen un esquema incompatible.
3. Comprobar: sin autenticar, denegado; cuenta Google verificada: lectura/escritura propias; otra cuenta: denegado; proveedor distinto: denegado; registro malformado: denegado; eliminación propia: permitida.
4. Publicar reglas solo después de las pruebas y verificar crear, editar y borrar un registro de prueba, sincronización y exportación. Subir el archivo de reglas a GitHub NO las activa en Firebase.
5. Mantener Spark, sin facturación. Revisar Authentication → Users (usuarios desconocidos no son por sí solos un problema), métodos de acceso y dominios autorizados; conservar solo los necesarios. Proteger las cuentas Google y GitHub con MFA.
6. App Check: registrar la app web con reCAPTCHA v3 (comprobar el plan gratuito y su cuota en la consola). Añadir SOLO la clave pública del sitio como appCheckSiteKey en firebaseConfig. NO subir el secreto reCAPTCHA ni tokens de depuración. Publicar la app con esa clave, verificar tanto móvil como escritorio y observar métricas en App Check antes de activar enforcement en Firestore. App Check no es un límite individual ni impide todo abuso.
7. Revisar gráficos de uso de Firestore (lecturas, escrituras, eliminación, almacenamiento) y deshabilitar cuentas abusivas. Cuotas Spark compartidas: 50.000 lecturas, 20.000 escrituras y 20.000 eliminaciones/día, 1 GiB de datos. No hay cuotas individuales de lectura nativas. No activar Blaze para evitar cargos sin autorización.

## Qué incluye esta versión

- Elimina la autenticación de emulador de producción.
- Bloquea callbacks de historial y sesiones obsoletas; limpia interfaz y diálogos al cambiar de usuario.
- Escape de identificadores HTML, validación de colores y protección CSV contra fórmulas.
- Valida importaciones antes de escribir y exige conexión/lectura de servidor para reemplazar datos. Las importaciones grandes se dividen en lotes y NO son atómicas globalmente: exportar antes.
- Reglas sin coincidencias permisivas solapadas; validación de tipos y límites de tamaño de listas (1.000 clientes, 5.000 proyectos, 10.000 tareas; también rige el máximo Firestore de 1 MiB por documento). No son cuotas diarias ni mecanismos anti-DoS. Los límites deliberadamente amplios reducen el riesgo de incompatibilidad con datos existentes.
- Mantiene caché persistente para trabajar sin conexión; no es una bóveda cifrada ni se garantiza borrado seguro tras cerrar sesión. Utilizar solo dispositivos de confianza. En dispositivos compartidos sincronizar, cerrar sesión y borrar almacenamiento del sitio.
- La configuración App Check es opcional hasta registrar la clave. No se añade gestor de contraseñas.

## Pruebas
- `node tests/unit.cjs` (sin instalar dependencias).
- `node tests/security-test.cjs` (requiere Playwright y Chromium; usa Firebase simulado, sin acceder a datos reales).
- Reglas del servidor: requieren emulador oficial o Rules Playground. No afirmar validación de producción sin esas pruebas.
- Revisar CSP/restricciones de dependencias y la cuenta GitHub antes de ampliar funcionalidades. Una CSP estricta debe probar el flujo Google popup/redirect en dispositivos reales.

Referencias oficiales:
- https://firebase.google.com/docs/firestore/security/rules-structure
- https://firebase.google.com/docs/firestore/manage-data/enable-offline
- https://firebase.google.com/docs/app-check/web/recaptcha-provider
- https://firebase.google.com/docs/app-check/enable-enforcement
- https://firebase.google.com/docs/firestore/quotas
