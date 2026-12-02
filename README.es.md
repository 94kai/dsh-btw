<p align="center">
  <img src="https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/branding/dsh-btw-banner.png" alt="DSH BTW" width="100%">
</p>

<div align="center">

# DSH BTW

**Pregunte en DeepSeek Harness, continúe en la misma burbuja y pegue los intercambios completados en el borrador del chat principal.**

[简体中文](README.zh-CN.md) · [English](README.en.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

[Registro de cambios](CHANGELOG.md) · [Apache-2.0](LICENSE)

[![Licencia: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![DSH Web Plugin](https://img.shields.io/badge/DSH%20Web-Plugin-0f766e.svg)](https://github.com/deepseek-ai/deepseek-harness)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)

</div>

> DSH BTW es un plugin para DeepSeek Harness mantenido por la comunidad, no un producto oficial de DeepSeek AI. Escriba `/btw su pregunta` en la conversación actual para obtener una respuesta contextual en una burbuja independiente sin interrumpir la tarea principal. Admite DSH Web y las aplicaciones de escritorio que integran DSH Web. A partir de `1.0.0`, los hosts no incluidos en la lista compatible serán rechazados de forma segura mediante la barrera de versión (la configuración instalada y los registros de la conversación se conservan).

## Características principales

- **Preguntas con contexto**: explique conceptos, resuma conclusiones o responda dudas puntuales sobre la conversación actual.
- **Por defecto solo responde**: no lee archivos nuevos, no navega por la red, no ejecuta comandos ni modifica código.
- **Burbuja de respuesta independiente**: admite Markdown, fórmulas matemáticas, copiar, contraer, expandir y cerrar. Puede ver múltiples respuestas simultáneamente.
- **Continúe en la misma burbuja**: cada burbuja reanuda su propia sesión secundaria. Otro `/btw` abre una burbuja sin el historial de las demás.
- **Pegue el hilo en el borrador**: **Pegar el hilo en el chat principal** añade en orden los intercambios completados de la burbuja, sin sustituir el borrador ni enviarlo. También puede copiar las respuestas de una en una.
- **Detenga solo el turno actual**: detener una respuesta de seguimiento conserva las respuestas anteriores. Cerrar la burbuja elimina el tema completo.
- **Internacionalización completa y temas**: sigue el tema claro u oscuro de DSH. Ofrece compatibilidad nativa con los 8 idiomas oficiales (español, inglés, chino, japonés, francés, alemán, ruso y portugués).

## Capturas de pantalla

### Pregunta secundaria en DSH nativo

La conversación principal permanece intacta y la respuesta secundaria aparece directamente sobre el cuadro de entrada.

![Burbuja de respuesta independiente en la conversación](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-conversation.png)

### Menú de comandos

Escriba `/` y seleccione `btw` en Comandos, o escriba directamente `/btw su pregunta`.

![Entrada btw en el menú oficial de comandos](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-command-menu.png)

### Burbujas de respuesta independientes

Cada burbuja reúne las preguntas y respuestas de un tema. Puede contraer o cerrar la burbuja completa.

![Múltiples burbujas de respuesta con controles](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-bubbles.png)

### Configuración de preguntas secundarias

Abra **Plugins** y seleccione `@michengai/dsh-btw` para configurar las herramientas permitidas y el estilo de respuesta en la página de detalles. El campo del prompt muestra el estilo integrado y se puede editar directamente.

![Formulario de configuración en la página de detalles](assets/screenshots/btw-settings-panel.png)

### Dibujar diagramas en preguntas secundarias

Con `pele_draw` en la lista blanca, la pregunta secundaria también puede generar diagramas dentro de su propio panel sin alterar el chat principal.

![Renderizado de diagramas con pele_draw](assets/screenshots/btw-pele-draw.png)

## Ecosistema de productos DSH

Si desea utilizar la estación de trabajo de escritorio, descargue [DSH Codex Desktop](https://github.com/MichengAI/dsh-codex-desktop/releases). Si ya cuenta con [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness), instale los complementos según sus necesidades. A continuación se enumeran 11 plugins desarrollados internamente; la inclusión real en la versión de escritorio depende de las notas de la versión y el catálogo integrado correspondientes.

| Plugin | Utilidad |
| --- | --- |
| [Codex UI](https://github.com/MichengAI/dsh-codex-ui) | Organizar proyectos y sesiones, búsqueda de tareas y navegación |
| [Agency Agents](https://github.com/MichengAI/dsh-agency-agents) | Seleccionar e invocar especialistas según la tarea |
| [Skills Manager](https://github.com/MichengAI/dsh-skills-manager) | Buscar, activar, crear e importar habilidades locales |
| [Archive Manager](https://github.com/MichengAI/dsh-archive-manager) | Buscar, restaurar y depurar sesiones archivadas |
| [IM Connect](https://github.com/MichengAI/dsh-im-connect) | Asignar tareas y recibir respuestas desde mensajería instantánea |
| [Automation](https://github.com/MichengAI/dsh-automation) | Ejecutar tareas programadas y ver historiales de ejecución |
| [BTW](https://github.com/MichengAI/dsh-btw) | Consultas contextuales rápidas sin interrumpir la tarea principal |
| [Simplify](https://github.com/MichengAI/dsh-simplify) | Limpiar y optimizar cambios de Git con `/simplify` |
| [PUA](https://github.com/MichengAI/dsh-pua) | Guiar al agente para rectificar enfoques en fallos y verificar resultados |
| [Code Review](https://github.com/MichengAI/dsh-code-review) | Iniciar revisiones de código independientes con `/review` |
| [Codex Pet](https://github.com/MichengAI/dsh-codex-pet) | Avisos de sesión, aprobaciones de herramientas y respuestas mediante mascota |

## Requisitos previos

- DeepSeek Harness instalado.
- Rango de compatibilidad del host: DeepSeek Harness `0.2.2-rc.1` en adelante (`>=0.2.2-rc.1 <0.4.0-0`), verificado con `0.2.2-rc.1`, `0.2.2-rc.5`, `0.3.0-rc.1` y `0.3.0-rc.2`. Las actualizaciones dentro de la misma generación no requieren esperar nuevos lanzamientos del plugin. En los hosts 0.3.x el runtime de subagentes elige el historial heredado (solo turnos completados), por lo que la pregunta secundaria incluye el turno en curso de la conversación principal como texto de referencia de solo lectura, igual que en hosts anteriores.
- Rango de compatibilidad de idiomas: los 8 idiomas integrados (español, inglés, chino, japonés, francés, alemán, ruso y portugués) son seleccionables de forma nativa.
- Los hosts anteriores a `0.2.2-rc.1` (incluyendo las series 0.2.0 y 0.2.1) ya no son compatibles. Las versiones no compatibles y los cambios destructivos de la generación `0.4.0` son bloqueados por la barrera de versión. Los usuarios de hosts anteriores deben permanecer en `1.3.12`, y los usuarios de `0.1.x` deben instalar `0.1.24`.
- Node.js 22+, capaz de ejecutar el comando `dsh` en la terminal.

## Instalación

Los siguientes comandos usan el perfil `web`. Adáptelo a su entorno según corresponda. Desactive otros plugins que proporcionen el comando `/btw` antes de la instalación.

### Instalar desde el código fuente

Ejecute estos comandos desde la raíz del repositorio (donde está `package.json`):

```sh
npm ci --ignore-scripts
npm run build
dsh plugin --profile web add . --ignore-scripts
```

También puede introducir la ruta absoluta del proyecto compilado en **Plugins → Añadir plugin** en DSH. `@latest` instala la versión de npm, sin cambios locales sin publicar.

### Instalar desde npm mediante un agente

Envíe el siguiente mensaje a cualquier agente capaz de ejecutar comandos de terminal local:

```text
Instale el plugin de DSH @michengai/dsh-btw en el perfil web local ejecutando: dsh plugin --profile web add @michengai/dsh-btw@latest --registry=https://registry.npmjs.org/. Tras la instalación, ejecute dsh --profile web --dump-config para comprobar que incluye michengai-btw y explíqueme cómo recargar DSH y comenzar a usarlo.
```

### Instalar desde npm manualmente

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

dsh plugin --profile web add @michengai/dsh-btw@latest --registry=https://registry.npmjs.org/
```

### Recargar

Instale o actualice después de terminar las tareas en curso; la aplicación de escritorio puede reiniciarse automáticamente. Si el cambio no surte efecto, use la acción de recarga de la aplicación o reinicie el servicio `dsh web`. No basta con actualizar la ventana del navegador.

En hosts anteriores a `0.2.2-rc.1` (incluyendo las series 0.2.0 y 0.2.1), la instalación de `@latest` será rechazada por la barrera de versión y el plugin no se ejecutará. En hosts 0.2.x anteriores permanezca en `1.3.12`; para `0.1.x`, instale `0.1.24`. El rechazo no elimina las configuraciones existentes ni los registros de las sesiones principales.

## Uso

### Consultar texto seleccionado

Seleccione texto en el cuerpo de un mensaje de la conversación y elija «Preguntar sobre este texto» en la barra flotante superior. Ingrese su duda y presione Enter o pulse «Explicar esto». Shift+Enter para salto de línea, Esc para cancelar. La respuesta se mostrará en una burbuja independiente de BTW, permitiendo desplegar la cita original.

- Admite párrafos convencionales, listas y bloques de código; hasta 8.000 unidades de código UTF-16 por selección (incluidos espacios en blanco). Si se supera el límite se avisará sin truncar el texto.
- La cita se fija al seleccionarla y no cambiará aunque el mensaje continúe generándose. El resto del contexto proviene del chat principal en el momento del envío.
- No ocupa ni limpia el borrador del cuadro de entrada principal; las selecciones entre múltiples mensajes, en cuadros de entrada o en salidas de herramientas no mostrarán este menú.
- La barra también ofrece «Añadir a la conversación», agregando la cita al borrador actual y enfocando el cuadro de entrada sin enviarla automáticamente. Durante el envío de mensajes la adición se suspende. El clic derecho conserva el menú nativo del navegador.
- Admite selecciones mediante teclado dentro del elemento de texto; al soltar Shift se enfoca la barra flotante. Los navegadores sin soporte de Popover API recurren a una capa fija (fixed), que puede verse afectada por recortes de diseño del host.
- Tratamiento diferenciado respecto a `dsh-better-sidebar`: BTW solo gestiona el cuerpo de la conversación; la vista previa de archivos y el editor conservan la opción original «Añadir a la conversación» del plugin lateral, evitando barras duplicadas.
- Las nuevas entradas dependen de los selectores DOM del texto del host. En diseños no reconocidos se conserva el comportamiento original del clic derecho y se puede seguir utilizando `/btw`.

### Consultas mediante comando

En una conversación con contexto previo introduzca:

```text
/btw Resume la solución anterior en una sola frase
```

Si el host de DSH admite atajos, en macOS **⌘⌥Y** abre por defecto un cuadro de consulta separado. Enter envía la pregunta, Shift+Enter inserta un salto de línea y Esc cancela. El borrador principal no cambia. Busque `BTW` en los ajustes de atajos para cambiar la combinación.

| Objetivo | Acción |
| --- | --- |
| Hacer una pregunta secundaria | Escriba `/btw su pregunta` y envíe, o elija `btw` en el menú `/` |
| Ver la respuesta | Espere a que la burbuja independiente sobre el cuadro de entrada devuelva la respuesta |
| Hacer una pregunta de seguimiento | Escríbala al pie de la misma burbuja. Enter o **Seguir preguntando** la envía; Shift+Enter inserta un salto de línea. |
| Copiar la respuesta | Pulse el botón de copia de esa respuesta. |
| Pegar el hilo en el borrador | Pulse **Pegar el hilo en el chat principal** en la parte superior de la burbuja. Solo se añaden los intercambios completados. El borrador existente se conserva y puede editarlo antes de enviarlo manualmente. |
| Contraer o expandir | Pulse el icono de pliegue o despliegue en la esquina superior derecha |
| Detener el turno actual | Pulse **Detener respuesta**. Una vez detenida la respuesta de seguimiento, podrá consultar las respuestas anteriores y seguir preguntando. Si detiene el primer turno antes de recibir respuesta, la burbuja se cierra. Si no se logra detener la respuesta, puede volver a intentarlo. |
| Cerrar la burbuja | Cierre las burbujas finalizadas |

Los intercambios se pegan en el orden de las preguntas. En cada par se añaden los rótulos en negrita **Pregunta** y **Respuesta** sobre el Markdown original. No se pegan los turnos sin respuesta, fallidos o detenidos ni las citas que se muestran por separado. Puede pegar el hilo aunque la burbuja esté contraída.

Si necesita ejecutar comandos, modificar código o continuar la tarea principal, use la conversación ordinaria. De forma predeterminada, BTW solo responde a partir del contexto existente.

BTW solo acepta texto. Si el cuadro de entrada incluye imágenes o archivos adjuntos, rechazará la pregunta secundaria conservando el texto y los adjuntos; retire los archivos e inténtelo de nuevo.

### Contexto de seguimiento y recuperación tras recargar

- La primera pregunta de una burbuja nueva usa la bifurcación nativa de DSH para crear una sesión secundaria persistente con un identificador fijo, a partir del chat principal en ese momento. En cada seguimiento, la fábrica de agentes del host recupera el historial de esa sesión por el mismo identificador. Al finalizar la respuesta se libera la instancia. No se vuelve a bifurcar el chat principal ni se reenvían los intercambios anteriores. La cita original se conserva; el seguimiento no incorpora automáticamente los mensajes más recientes del chat principal ni los intercambios de otras burbujas, y se aplica la ventana de contexto habitual del host.
- La primera pregunta lleva el encabezado **Pregunta secundaria actual del usuario:**. Al reanudar la misma sesión secundaria, el mensaje del usuario contiene solo el texto original de la pregunta de seguimiento. BTW aporta por separado las reglas fijas, el estilo de respuesta y los permisos de herramientas en el contexto de ejecución de la sesión secundaria, sin modificar el historial heredado del chat principal, el prompt del sistema ni las definiciones de herramientas.
- Al alcanzar 50 intercambios completados o un millón de unidades de código UTF-16, conserve la burbuja y abra otro tema con `/btw`.
- Tras recargar la misma conversación en la misma pestaña, se pueden recuperar los intercambios completados desde `sessionStorage`. El espacio es limitado: tienen prioridad las burbujas que siguen abiertas y han recibido respuestas recientemente. No se reenvían solicitudes que estuvieran en curso. Cerrar una burbuja elimina su copia local; no hay sincronización entre dispositivos.
- Para que funcionen las burbujas, el host debe guardar las sesiones de forma persistente. Si una sesión secundaria ya establecida no se puede restaurar, BTW no crea otra con el historial parcial del navegador. Puede pegar los intercambios anteriores en el borrador y abrir una nueva burbuja con `/btw` para continuar.
- Si una burbuja solo tiene la copia local de la versión de prueba anterior, el primer seguimiento tras actualizar usa los intercambios completados recientes como referencia para crear una sesión secundaria: hasta 8 turnos y 16.000 unidades de código UTF-16 en total. Después, BTW reanuda el historial de esa sesión sin volver a enviar esos intercambios.

## Configuración

Ambos campos son opcionales. Por defecto, las respuestas usan el estilo integrado y no se puede invocar ninguna herramienta.

Abra **Plugins**, busque `@michengai/dsh-btw` y pulse en **Configuración**. La ubicación de la página coincide con la de `dsh-subagent-default-model`.

| Parámetro | Función |
| --- | --- |
| **Herramientas permitidas** | Los administradores pueden autorizar herramientas explícitamente, una por línea (por ejemplo, `pele_draw`). No se pueden invocar las que no figuren en la lista. |
| **Prompt personalizado** | Solo sustituye el estilo de respuesta integrado. Edite el texto precargado o guarde el texto original para restaurar el valor predeterminado. |

Instrucciones:

- La lista solo afecta a las preguntas secundarias, no al chat principal. Añadir un nombre de herramienta que no existe no hace que esté disponible.
- `send_message` está bloqueado en todos los turnos, aunque figure en la lista. BTW no reenvía los intercambios automáticamente. Para llevar los intercambios completados al chat principal, pulse **Pegar el hilo en el chat principal** para añadirlos al borrador y envíelo manualmente.
- El prompt personalizado no puede cambiar las reglas fijas de las preguntas secundarias ni los permisos de herramientas.
- Las modificaciones surten efecto en la siguiente consulta secundaria sin requerir recargar el plugin.

### Ejemplo: dibujar diagramas en consultas secundarias

[`dsh-pele`](https://github.com/hesheng01/dsh-pele) proporciona la herramienta `pele_draw`, que renderiza código fuente Mermaid como tarjetas de diagramas SVG en la sesión. Al añadir `pele_draw` a **Herramientas permitidas**, la consulta secundaria también podrá generar diagramas.

> Nota: `dsh-pele` es un plugin reciente que aún no está publicado en npm ni figura en el mercado de plugins. Puede instalarse clonando el repositorio de GitHub y añadiendo el directorio `plugin` al perfil:
>
> ```bash
> git clone https://github.com/hesheng01/dsh-pele.git
> dsh plugin --profile <profile> add <ruta_absoluta>/dsh-pele/plugin
> ```
>
> La primera vinculación requiere reiniciar el Host.

## Desinstalación

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

dsh plugin --profile web remove @michengai/dsh-btw
```

Surte efecto tras recargar DSH. Desactivar o actualizar el plugin no elimina los registros de la conversación principal.

## Desarrollo local

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
npm ci --ignore-scripts
npm run check
```

`npm run check` ejecuta la comprobación de tipos, las pruebas y la compilación.

La línea base de desarrollo y compilación es `0.3.0-rc.2`. `npm run test:compat` compila con dicha línea base y ejecuta el conjunto de pruebas en cada una de las versiones de host aisladas. Los modelos emplean adaptadores de prueba. Las pruebas de componentes DOM no sustituyen la verificación real en navegadores.

Tanto GitHub como npm contienen el directorio `lib` ejecutable; tras modificar el código fuente ejecute `npm run build` antes de realizar una confirmación (commit).

## Licencia

[Apache-2.0](LICENSE) © 2026 MichengAI.
