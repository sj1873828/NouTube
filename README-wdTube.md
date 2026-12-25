# wdTube 0.7.13

Fork de NouTube sin cuenta ni servidor del desarrollador: sincronización por tu propio WebDAV (Probar, Aceptar y Sincronizar, con día y hora de la última sincronización), icono triangular rojo/blanco 3D en todos los iconos, grupos de servicios web propios ilimitados (Ajustes → Otros servicios) y primera sincronización con prioridad del servidor e instalable junto a NouTube.

## Grupos de servicios

Cada grupo tiene nombre, interruptor visible/oculto y tantas sub-URL (nombre + URL) como quieras, sin límite. Las sub-URL de un grupo comparten caché, cookies y sesión entre sí; cada grupo está aislado de los demás: en Android con un perfil AndroidX WebKit por grupo (si el WebView del sistema no soporta perfiles múltiples, `MULTI_PROFILE`, la app avisa de que no puede aislarlos en vez de fingirlo) y en escritorio con una partición persistente de Electron por grupo. YouTube y YouTube Music forman su propio grupo, el de siempre, conservando su sesión actual. Un grupo oculto no aparece en el selector principal y se recupera (mostrar u abrir) en Ajustes → Otros servicios. Los grupos, sus sub-URL y si están ocultos viajan en la sincronización WebDAV con el resto de ajustes; los servicios planos de versiones anteriores se migran a grupos de una sola sub-URL. Al eliminar un grupo se borra también su caché, cookies y sesión aisladas.

— Ángel
