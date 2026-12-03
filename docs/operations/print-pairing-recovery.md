# Recuperación de impresora de caja
El agente Windows conserva su token en LOCALAPPDATA/CafeEpicoOps; OPS guarda la vinculación en localStorage y una copia IndexedDB del mismo origen, sin enviar el token a la base de datos ni crear una API de recuperación pública. Sólo se restaura una copia que el puente local autentica y si no existe una vinculación válida en el navegador.
- Mantener la misma URL y perfil de navegador. No limpiar datos del sitio deliberadamente esperando una restauración; IndexedDB también puede eliminarse. El cambio de origen o perfil exige una vinculación explícita.
- Ejecutar en el mismo usuario de Windows: powershell -ExecutionPolicy Bypass -File .\tools\print-bridge\Recuperar-ImpresoraOPS.ps1 -Install
- En caso de pérdida total, abrir Recuperar impresora OPS, pegar el token y probar/guardar; activar la estación de caja si también se perdió su configuración. No reactivar automáticamente estaciones antiguas.
- Si se sospecha que un token fue expuesto, usar Install-CafeEpicoPrintBridge.ps1 -ResetToken durante un momento sin impresiones, y volver a vincular. No copiar tokens a Git, correo ni capturas.
- El instalador configura duración ilimitada y tres reinicios por fallo del proceso. No es un supervisor de bloqueos del proceso; el POS muestra falta de respuesta.
- La cola y el bloqueo atómico existentes no se alteran. Si el resultado de una impresión es incierto, revisar físicamente antes de reimprimir.
## Pruebas en caja
1. Vincular y validar estado; recargar y comprobar estado.
2. Eliminar exclusivamente cafe-epico-printer-bridge-v1 de localStorage, conservando IndexedDB, recargar y comprobar restauración autenticada.
3. Abrir otro origen/perfil y confirmar que no recibe automáticamente el token. Recuperar desde el acceso directo.
4. Con la cola vacía, detener el puente y comprobar alerta; arrancarlo y verificar recuperación sin repetir tickets.
5. Imprimir un ticket y una comanda de prueba. No ejecutar pruebas con la cola real en proceso.
