# Club Zarco

App del club: el plan de cada viernes y los chats con familias y alumnos.

## Qué hay

- **Login por perfil**: monitor, padre o madre (correo y contraseña), o alumno (**nombre, apellidos y contraseña**, sin correo). Una cuenta solo entra con el perfil con el que se creó.
  - Por dentro, a cada alumno se le da un correo interno que no existe hecho con su nombre (Lucía Martín Pérez → `lucia.martin.perez@alumnos.clubzarco.app`). Es lo que verás en Authentication.
  - Dos alumnos no pueden tener el mismo nombre y apellidos: al segundo la app le pide añadir su segundo apellido.
  - Familias y monitores que olvidan la contraseña: «He olvidado mi contraseña», debajo de Entrar. Firebase les manda un correo con un enlace para poner otra (a veces llega a spam). El texto del correo se cambia en la consola de Firebase → Authentication → Plantillas.
  - Si un alumno olvida la contraseña no hay correo para recuperarla: borra su cuenta en Authentication (y su perfil en Gestión → Personas) para que la cree de nuevo.
- **Alumno**: el plan del viernes y **Mensajes**, los privados que le escriben los monitores (puede contestar, pero no empezar una conversación).
- **Padre o madre**: el plan, sus **Grupos** (chats de familias en los que entra con un código de 6 caracteres, de un solo uso) y **Mensajes** privados de los monitores.
- **Monitor**: el plan (crearlo y editarlo), **Grupos** (crear chats de familias y sus códigos) y **Privados**: escribir por privado a cualquier familia o alumno. Cada privado lo ven solo ese monitor, esa persona y el administrador.

## Administrador

Hay una sola cuenta de administrador, la del dueño de la app. Entra con el perfil **Monitor** y tiene además la pestaña **Admin**:
- Ver todas las cuentas, buscarlas y filtrarlas por rol.
- Cambiar el rol de cualquiera, bloquear y desbloquear cuentas (una cuenta bloqueada no ve el plan ni escribe en los chats) y eliminar perfiles.
- Crear y borrar códigos de monitor.
- Borrar mensajes de cualquier chat y borrar chats de familias enteros.

Su identificador está en dos sitios que tienen que coincidir: `esAdmin()` en `web/firestore.rules` y `adminUid` en `web/config.js`.
Eliminar un perfil no borra la cuenta de acceso: para borrarla del todo, consola de Firebase → Authentication.

### Copia de seguridad

Gestión → **Copia** (solo el administrador, no los coordinadores). Sin nada automático ni de pago.
- **Guardar copia:** un archivo `copia club zarco AAAA-MM-DD.json` con cuentas, planes, asistencias, grupos (con mensajes y miembros) y tabla de preceptuados. **No lleva** contraseñas, privados ni notas, ni tampoco objetos perdidos, equipos, disponibilidad o códigos.
- Hazla desde el ordenador con Chrome o Edge y guárdala en la carpeta **`copia de seguridad`** del proyecto. La primera vez hay que elegirla. En el móvil va a Descargas.
- **Esa carpeta no se sube nunca a GitHub** (está en `.gitignore`), porque el repositorio es público y el archivo lleva datos de menores. Por eso la copia está solo en este ordenador.
- **Recuperar:** se elige un archivo, la app enseña qué falta ahora y se marca lo que se quiere devolver. Solo crea lo que falta; nunca cambia lo que existe. Los mensajes vuelven con la marca «Recuperado».
- Una cuenta recuperada entra con su contraseña de siempre, salvo que se haya borrado también en Firebase → Authentication.
- A los 30 días sin copia sale un «!» en la pestaña Gestión, si no hay nada por revisar (`DIAS_COPIA` en index.html). La fecha está en `sistema/copia`.

### Gestión y consejos de la primera vez

- El administrador y los coordinadores tienen una sola pestaña, **Gestión**, con: Por aprobar, Códigos de monitor, Personas, Estadísticas y Copia (esta solo el administrador). Lleva el número de lo que hay por revisar. Está en `vGestion()` y `GV()`.
- La primera vez que un monitor entra en Plan, Grupos, Privados, Preceptuados o Gestión le sale un consejo abajo con «Entendido» (`PISTAS` en index.html). Se guarda en cada móvil; desde la campana se pueden volver a ver.
- Para formar a monitores nuevos: `documentos/4 - Guía para monitores.pdf`.

### Coordinadores

Son monitores con casi todos los permisos del administrador. **Solo el administrador los nombra o los quita**: Gestión → Personas → «Hacer coordinador» en la cuenta de un monitor.
- **Pueden:** aprobar y rechazar cuentas e hijos, crear códigos de monitor, bloquear, eliminar y cambiar el tipo de las cuentas de monitores, familias y alumnos, ver las estadísticas y la tabla de preceptuados de otros (sin notas), y borrar grupos y mensajes de los grupos. Les llegan los mismos avisos que al administrador.
- **No pueden:** leer los privados de otros monitores, nombrar coordinadores, ni tocar la cuenta del administrador o de otro coordinador.

Es el campo `coordinador: true` en `usuarios/{uid}`. Lo comprueban `esCoordinador()`, `gestiona()` y `puedeTocar()` en `web/firestore.rules`, `gestiona()` en `web/index.html` y `gestores` en `servidor/avisos.mjs`.

## Instalar en el móvil (PWA)

La app se puede instalar como una app normal, con el icono del club y a pantalla completa:
- **Android (Chrome)**: sale arriba el aviso «Instala la app» → **Instalar**. También desde el menú ⋮ → «Instalar app».
- **iPhone/iPad**: en Safari, Compartir → «Añadir a pantalla de inicio». El botón «Instalar» de la app enseña estos pasos.

Al publicar un cambio, sube también el número de `web/version.json` y el de `VERSION_APP` en `web/index.html` (los dos iguales): así las apps abiertas o instaladas se recargan solas con la versión nueva. Cada publicación llega sola a las apps instaladas (las páginas se piden primero a internet). Archivos: `web/manifest.webmanifest`, `web/sw.js` y los iconos `web/icon-*.png`, `web/apple-touch-icon.png`, `web/favicon.png`.

## Avisos en el móvil

Cada persona los activa en su móvil: tarjeta «¿Te avisamos en el móvil?» en el plan, o la campana de arriba. En iPhone solo funcionan con la app instalada en la pantalla de inicio.

Qué avisa:
- **Plan nuevo o cambiado** → a todos (menos a quien lo edita).
- **Mensajes privados** → a quien los recibe.
- **Mensajes en los grupos de familias** → a los padres del grupo y al monitor que lo creó.
- **Solicitudes de código de monitor, cuentas nuevas e hijos por aprobar** → al administrador y a los coordinadores.
- **La tarde antes del plan (18:00–22:00)** → a los padres que aún no han dicho si su hijo va (o que no han elegido a sus hijos).

Cómo funciona: cada móvil guarda su «dirección de avisos» en `push/{uid}`. El programa `servidor/avisos.mjs` lo ejecuta GitHub cada 15 minutos (`.github/workflows/avisos.yml`), mira qué ha pasado desde la vez anterior (lo apunta en `sistema/avisos`) y manda los avisos con Firebase Cloud Messaging. Todo gratis. GitHub a veces se retrasa unos minutos.

### Avisos rápidos (opcional)

Con esto los avisos salen en cuanto pasa algo, sin esperar a la revisión de cada 15 minutos, que sigue como respaldo.
Cuando se guarda un plan, se manda un mensaje, se crea una cuenta de familia o se pide añadir un hijo, la app llama a un servicio de Cloudflare (`servidor/cloudflare/worker.js`) y este arranca el programa de GitHub. Las solicitudes de código de monitor y las cuentas de alumnos siguen saliendo en la revisión de cada 15 minutos.

**Está encendido:** `avisosUrl` en `web/config.js` apunta a `https://avisos-zarco.clubzarco.workers.dev/` (cuenta de Cloudflare del administrador). Dejándolo vacío se apaga.
Ojo: en España algunas compañías bloquean direcciones de Cloudflare durante los partidos de fútbol. Mientras dure el bloqueo, quien use esas compañías no arranca los avisos rápidos y le salen en la revisión periódica.

Para montarlo de nuevo:
1. **Clave de GitHub:** Settings (de tu cuenta) → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token. «Only select repositories»: solo `club-zarco`. Permisos: **Actions: Read and write**, nada más.
2. **Cloudflare** (gratis, sin tarjeta): Workers & Pages → crear un Worker «Hello World» → Edit code → borrar lo que haya, pegar `worker.js` → Deploy.
3. En ese Worker: Settings → Variables and Secrets → Add → tipo **Secret**, nombre `GITHUB_TOKEN`, valor: la clave. Deploy.
4. Abrir la dirección `https://….workers.dev`: tiene que poner «Clave de GitHub: puesta».
5. Poner esa dirección en `avisosUrl`, subir la versión y publicar.

La clave no va nunca en el repositorio. Si caduca, los avisos vuelven solos a salir cada 15 minutos: hay que crear otra y cambiarla en el paso 3. Tope: 150 arranques al día (`MAX_DIA`). De 23:00 a 7:00 no se arranca. Si se cambia `worker.js`, hay que volver a pegarlo en Cloudflare.

### Puesta en marcha (una vez)

1. Sube esta carpeta a un repositorio de GitHub.
2. Firebase → ⚙ Configuración del proyecto → **Cuentas de servicio** → **Generar nueva clave privada**. Se descarga un archivo .json: es una clave secreta, no la subas al repositorio ni la compartas.
3. GitHub → el repositorio → Settings → Secrets and variables → Actions → **New repository secret**: nombre `FIREBASE_SA`, valor: todo el contenido del .json.
4. GitHub → Actions → «Avisos» → **Run workflow** para probarlo.

Para ver qué mandaría sin mandar nada, en tu ordenador: `cd servidor`, `npm install`, y `FIREBASE_SA_ARCHIVO=ruta/al/archivo.json node avisos.mjs --prueba`.

Ojo: si el repositorio es público y pasa 60 días sin cambios, GitHub pausa las tareas programadas; se reactivan en Actions con «Enable workflow».

## Preceptuados (monitores)

Pestaña **Preceptuados** (solo monitores). Cada monitor:
- Pulsa **Elegir alumnos** y marca a sus preceptuados (de todos los niños del club).
- En la tabla marca, mes a mes del curso (septiembre a junio), si ya ha tenido la preceptuación con cada uno. Arriba de cada mes sale cuántos lleva (p. ej. 3/5); el mes actual está resaltado. Con ‹ › se cambia de curso.
- En **Notas**, debajo de cada nombre, apunta de qué han hablado (con fecha); se pueden borrar.

**Las notas solo las ve el monitor que las escribe**, ni siquiera el administrador (lo impiden las reglas de Firebase). De los demás monitores («Ver los de…»), el administrador y los coordinadores solo ven la tabla: los nombres y los meses marcados. No pueden cambiar nada. Quien tenga acceso a la consola de Firebase sí podría abrir la base de datos.

Cada alumno solo puede ser preceptuado de **un monitor**. Al elegir alumnos, los que ya tiene otro salen con «Ya está con …» y, si se intenta marcar, sale un aviso y no deja cogerlo (también lo impiden las reglas de Firebase). El registro de quién tiene a cada alumno está en `asignacionPrecep/{clave}`: los monitores solo ven ahí el nombre del alumno y de su monitor, nunca las notas ni los meses. Se guarda en `preceptuacion/{uid}` (la lista), `preceptuacion/{uid}/meses/{clave}` (los meses) y `preceptuacion/{uid}/ninos/{clave}` (las notas). Los meses antiguos, que estaban con las notas, se pasan solos cuando el monitor abre la pestaña.

## Estadísticas (administrador)

Gestión → **Estadísticas**. Salen de lo que confirman las familias (Va / No va), no de quién va de verdad:
- Número de planes, niños de media por plan, % de respuestas y niños en el club.
- Barra por plan (van / no van) y los 3 planes con más gente.
- Lista de niños con cuántas veces van, no van o no responden. «Falta a menudo»: en los 4 últimos planes no ha ido a 3 o más (filtro para verlos).

Cada vez que se guarda un plan se copia en `planesHistorial/{fecha}`; las estadísticas cuentan desde que existe esa copia (el plan actual se añade solo al abrirlas).

## Sin conexión

La app guarda en el móvil lo último que vio (caché de Firestore) y abre aunque no haya cobertura. Sin conexión sale arriba un aviso amarillo; lo que se marque (Va / No va), los mensajes y los cambios del plan se guardan en el móvil con ⏳ y se envían solos al volver la cobertura. Hace falta haber abierto la app con internet al menos una vez en ese móvil.

## Dónde está cada cosa

- `web/index.html`: toda la app (estilos y código).
- `web/config.js`: los datos del proyecto de Firebase. Mientras no los pegues, la app funciona en **modo de prueba** (datos de ejemplo que no se guardan).
- `web/firestore.rules`: las reglas de seguridad de la base de datos.
- `web/logo.png`: el logo de la cabecera.

## Comandos

| Para… | Ejecuta |
|---|---|
| Probar en local | `npm run local` y abrir `http://127.0.0.1:8766` (con la config puesta, `?demo` fuerza el modo de prueba) |
| Publicar en Firebase (web + reglas) | `npm run deploy` |

## Cuentas de familias y alumnos: hay que aprobarlas

Cualquiera puede crearse la cuenta, pero **no ve nada hasta que el administrador o un coordinador la aprueba** (lo impiden también las reglas de Firebase). Solo ellos pueden aprobar o rechazar.

1. La familia escribe al registrarse el nombre de sus hijos. Le sale «Tu cuenta está pendiente»; cuando se aprueba, la app se abre sola.
2. Al administrador le sale un aviso en la app (y en el móvil, si tiene los avisos activados) y un número en **Gestión → Por aprobar**.
3. En cada nombre de hijo elige qué alumno es, lo añade tal cual si no tiene cuenta, o no se lo pone. Después **Aprobar** o **Rechazar**.

- Una familia puede quitarse hijos, pero para añadir otro tiene que pedirlo («+ Añadir otro hijo») y lo aprueba también el administrador. Las familias ya no ven la lista de alumnos.
- **Rechazadas**: no ven nada; se pueden aprobar si fue un error, o eliminar.
- **Por repasar**: las cuentas de antes de este cambio siguen funcionando. «Está bien» las quita de la lista; las que no se conozcan se bloquean.
- En `usuarios/{uid}`: `pendiente`, `rechazado`, `hijosPide` (nombres escritos por la familia), `pide` (cuándo lo pidió) y `aprobado`. `hijos` y `hijosClaves` solo los añade el administrador.

## Cuentas de monitor

Para crear una cuenta de monitor hace falta un **código de un solo uso** (colección `codigoMonitor`): al registrarse se marca como usado y ya no sirve para nadie más.

1. Quien quiere ser monitor elige Monitor → Crear cuenta → «¿No tienes código? Pídelo aquí» y rellena nombre, correo, teléfono y un mensaje.
2. Al administrador le sale un aviso arriba en la app (en cualquier pestaña) y un número rojo en la pestaña **Admin**, donde está la solicitud.
3. En Admin pulsas **Crear código** y luego **Enviar por correo** o **WhatsApp**, que abren el mensaje ya escrito con el código.

También puedes crear códigos a mano en Gestión → Personas, abajo («Códigos de monitor»).

## Asistencia al plan

- En la pantalla del plan, **solo los padres** marcan **Va / No va** por cada hijo (y los monitores, si un padre avisa por teléfono). El alumno no puede marcar: solo ve si sus padres lo han apuntado.
- Los hijos de cada familia los pone el administrador al aprobar la cuenta (mira «Cuentas de familias y alumnos»). Con «+ Añadir otro hijo» la familia pide otro; con × lo quita.
- Cada alumno entra en la lista (`alumnos`, solo para monitores) cuando se aprueba su cuenta; los que ya tenían cuenta se apuntan la primera vez que un monitor abre el plan. Al borrar un alumno desde Admin sale también de la lista.
- Un niño se reconoce por su nombre y primer apellido: así el alumno ve lo que han marcado sus padres. Conviene que lo escriban igual.
- Los monitores ven arriba del plan cuántos van, cuántos no y cuántos no han respondido, con la lista de todos los niños (alumnos con cuenta e hijos que han dado los padres). También pueden marcar ellos, por ejemplo si un padre avisa por teléfono.
- Se guarda por fecha del plan: `asistencia/{fecha}/respuestas/{nombre.apellido}`.

## Teléfonos de las familias

Los padres dan su teléfono al crear la cuenta. Los monitores lo ven en cada chat de familias (botón de personas arriba a la derecha), con enlace para llamar o abrir WhatsApp. El administrador lo ve además en Admin → Personas.

## Base de datos (Firestore)

- `usuarios/{uid}`: rol, nombre y chats en los que ha entrado (padres).
- `planes/viernes`: el plan actual.
- `privados/{uidMonitor_uidPersona}/mensajes`: chats privados de un monitor con un padre o un alumno.
- `chats/{id}/mensajes` y `chats/{id}/miembros`: chats de familias. `codigos/{código}` apunta a su chat y guarda quién lo ha usado.

## Teléfonos de los monitores

- Al crear la cuenta de monitor, el **teléfono de contacto es obligatorio**.
- Los padres ven en **Mensajes → Teléfonos de los monitores** la lista con botones para **Llamar** y **WhatsApp**.
- Los monitores que ya tenían cuenta sin teléfono ven una tarjeta en el Plan para añadirlo.
- Cualquiera (monitor o padre) puede cambiar su teléfono tocando su nombre arriba.
- Se guarda en `contactosMonitores/{uid}` (solo nombre y teléfono). Lo leen padres y monitores; los alumnos no. Al bloquear o eliminar a un monitor, desaparece de la lista.

## Disponibilidad de monitores

- En el Plan, los monitores ven «Monitores este viernes» y marcan **Puedo / No puedo**.
- Se ve cuántos pueden, cuántos no y quién falta por responder. Si hay menos de dos confirmados, sale un aviso.
- Solo lo ven los monitores (padres y alumnos no). Se guarda en `disponibilidad/{fecha}/monitores/{uid}`.

## Cambiar a un preceptuado de monitor

- Su monitor lo quita de su lista en «Elegir alumnos» y el nuevo lo añade a la suya. Ni los meses ni las notas se pasan.
- Al eliminar la cuenta de un monitor, sus preceptuados quedan libres para otro.

## Responder a un mensaje

- En cualquier chat (grupos y privados), cada mensaje tiene «Responder». Sale una barra encima de la caja de escribir con el mensaje citado (× para quitarla).
- El mensaje enviado muestra la cita; al tocarla, salta al mensaje original y lo resalta.
- Se guarda en el campo `resp` del mensaje (id, autor, nombre y hasta 120 caracteres del texto).

## Alumnos que se alejan

- En Preceptuados, si un alumno lleva **3 planes pasados seguidos sin ir** (marcado «No va» o sin responder), sale una tarjeta naranja arriba y un aviso rojo bajo su nombre.
- Los **sábados por la mañana** (10–14 h), el servidor de avisos manda una notificación a cada monitor con sus preceptuados que se están alejando (una vez por semana).
- El número de planes está en `RACHA_ALEJA` (index.html) y en `servidor/avisos.mjs` (el 3 del filtro).

## Sin privados con alumnos

- Los chats privados son solo entre monitores y familias. Los alumnos ya no tienen la pestaña Mensajes (solo ven el Plan, sin barra de pestañas).
- Al empezar un privado, el monitor solo puede elegir familias. Los privados antiguos con alumnos ya no se muestran.
- Las reglas de Firebase no dejan crear privados con alumnos ni escribir en los antiguos, y los alumnos no pueden leerlos.

## Aspecto: animaciones, burbujas e ilustraciones

- **Animaciones:** al cambiar de pestaña las tarjetas entran deslizando una tras otra; el botón Va / No va (y Puedo / No puedo) rebota al pulsarlo; los mensajes nuevos entran deslizando; las ventanas suben suavemente. Si el móvil tiene activado «reducir movimiento», no hay animaciones.
- **Burbujas de chat:** cada persona tiene un avatar y un color fijo (sale de su id, `colorDe`). Los mensajes seguidos de la misma persona van agrupados y el último lleva colita.
- **Ilustraciones:** las pantallas vacías (plan, mensajes, grupos, solicitudes, preceptuados, estadísticas, chat sin mensajes) tienen un dibujo que flota (`ILUS` en index.html).

## Cabecera del plan que se pliega

- La cabecera del Plan tiene un degradado azul y mide 210 de alto.
- Al bajar se va plegando en proporción a lo que se baja: desaparecen el chip, la fecha y el lugar, la cabecera blanca de arriba (logo y nombre) se recoge, y queda fija una barra azul de 84 con el nombre del plan a la izquierda.
- Al volver arriba todo vuelve a su sitio. Medidas en `HERO` y la lógica en `plegarHero()` (index.html).
- La cabecera de arriba (logo, nombre, avisos y Salir) es azul con el logo del club en blanco (dibujado en SVG dentro de index.html, `.logo`). En el Plan se vuelve transparente y queda dentro del azul de la cabecera del plan; al bajar es lo primero que desaparece. En las demás pestañas es una barra azul fina.
- **Sin modo oscuro:** la app siempre se ve en claro con fondo blanco, aunque el móvil esté en modo oscuro (`color-scheme: light` y `<meta name="color-scheme" content="only light">`). Los colores de modo oscuro siguen dentro de `light-dark()` por si algún día se quiere volver a activar.
- **Fondo animado:** detrás de toda la app hay un `<canvas id="fondo">` con manchas de luz difuminadas, círculos suaves, aros finos y puntitos en azules pastel que flotan muy despacio (`fondoAnimado()` en index.html). Se para cuando la app no está en pantalla y se queda quieto con «reducir movimiento». Las tarjetas y la barra de abajo son semitransparentes con efecto cristal (`--card` y `backdrop-filter`).
- **Pantalla de bienvenida:** al abrir la app sale `#bienvenida` (fondo azul, el logo blanco que encaja desde los lados, «clubzarco», la frase «Cada viernes, un plan para no perderse» y «BIENVENIDO»), y a los ~4 segundos sube y deja ver la app. Tocarla la salta; con «reducir movimiento» no sale. La frase se cambia en el HTML de `#bienvenida`.

## Equipos, reacciones y mensaje fijado
- **Equipos al azar:** en Asistencia, los monitores tienen «🎲 Hacer equipos». Eligen cuántos grupos (de 2 a 10) y se reparten los niños marcados como «Va». Se guardan en `equipos/{fecha}` y los ven todos los monitores; si cambia quién va, avisa para repartir otra vez.
- **Reacciones:** manteniendo pulsado un mensaje (o con ☺ / botón derecho) sale el menú con 👍 ❤️ 😂 😮 👏 🙏, Responder y Copiar. Se guardan en el mensaje como `reac.{uid} = {e, n}`. Al tocar una reacción se ve quién la ha puesto. Si se cambian los emojis, hay que hacerlo en `EMOJIS` (index.html) y en `reaccionValida` (firestore.rules). No mandan aviso al móvil.
- **Mensaje fijado:** en los grupos de familias, los monitores pueden fijar un mensaje arriba (`chats/{id}.fijado`). Al tocarlo se va al mensaje original.

## Cambios del plan, corregir mensajes y objetos perdidos
- **Cambios del plan:** al editar el plan, si cambia el día, la hora de quedada, la de recogida o el lugar, todos ven «Ha cambiado el plan: antes 17:30, ahora 18:00». Se guarda el primer valor publicado en `planes/viernes.antes` (`cambiosDe` en index.html); si se vuelve al valor original, el aviso desaparece. La notificación de «Cambios en el plan» también lo dice.
- **Corregir o borrar tu mensaje:** durante 15 minutos, desde el menú del mensaje. El límite está en `MIN_CORREGIR` (index.html) y en `mioYReciente` (firestore.rules). El administrador puede borrar siempre. Si el mensaje estaba fijado o citado, se actualiza.
- **Objetos perdidos:** al final del Plan. Los monitores los apuntan y los quitan con «Entregado»; las familias pueden decir «Es nuestro». Colección `perdidos`. Sin fotos y sin aviso al móvil.

## Primeros pasos, mensajes sin leer, menciones y deslizar
- **Primeros pasos:** a las familias a las que les falta añadir a su hijo o entrar en un grupo les sale una guía de 3 pasos en el Plan (hijo, grupo, avisos). Se puede ocultar (`zarco-guia-{uid}` en el móvil).
- **Mensajes sin leer:** número en la pestaña y en cada chat, y línea «Mensajes nuevos» al abrirlo. Hasta dónde ha leído cada uno se guarda en `lecturas/{uid}` (solo lo ve esa persona), así que vale para todos sus dispositivos. Al estrenarlo, todo lo anterior cuenta como leído. Al administrador no le cuentan los privados de otros monitores.
- **Menciones:** en los grupos, al escribir @ salen los nombres. Los monitores pueden mencionar a cualquier familia del grupo; las familias, a los monitores y a quien ya haya escrito (no ven la lista de miembros). Se guarda en el mensaje como `menc: {uid: nombre}` y la notificación dice «📣 X te ha mencionado».
- **Deslizar para responder:** arrastrar un mensaje hacia la derecha.
- **Salir del grupo:** las familias tienen «Salir del grupo» debajo del nombre, en los chats de grupo. Deja de ser miembro (`chats/{id}/miembros/{uid}`) y el chat se quita de su lista; para volver necesita un código nuevo. Los monitores no salen: ven todos los grupos.
- **Sacar a una familia:** los monitores, en un grupo → icono de las personas → «Sacar del grupo». Se borra de `miembros` y el chat se quita de su lista. Su código ya está gastado: solo vuelve si le dais uno nuevo.
- **Fondo de los chats:** dibujo suave con el logo y formas del club (SVG dentro del CSS de `.msgs`).
- **Cambiar de pestaña deslizando:** con el dedo, hacia los lados. No actúa dentro de un chat, al editar el plan, en los campos ni en las tablas que se mueven de lado.

## Sonidos
- 12 sonidos hechos con código (`SONIDOS` en index.html, sin archivos): enviar, mensaje que llega con el chat abierto, mención, Va / No va (y Puedo / No puedo), reaccionar, repartir equipos, plan nuevo, bienvenida, cambiar de pestaña, borrar un mensaje y error.
- Se quitan en la campana → «Sonidos de la app» (`zarco-sonidos`, en cada dispositivo). Solo suenan con la app abierta; el navegador no deja sonar nada hasta el primer toque, así que la bienvenida puede no sonar. El sonido de las notificaciones lo pone el móvil.

## Códigos de grupo de un solo uso
- Dentro de un grupo, los monitores pulsan «Ver códigos» (bajo el nombre): crear uno (con «para quién»), crear hasta 40 de golpe, copiarlos, mandarlos por WhatsApp, borrar los que no se han usado y ver quién usó cada uno.
- Cada código vale para una sola cuenta: se gasta en la misma operación en la que la familia entra (lo obligan las reglas de Firestore). Los códigos de antes, sin `unUso`, ya no valen; las familias que ya estaban dentro siguen.
