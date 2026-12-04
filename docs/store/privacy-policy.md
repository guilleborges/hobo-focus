# Hobodoro Privacy Policy / Política de privacidad

<!--
Notes for the owner (delete this block before publishing):
- Fill in every [CONTACT EMAIL] and [DATE].
- The app UI is English-only today, so the Spanish text gives the English on-screen labels in parentheses. If Spanish UI ships (phase-4.md 4A, optional), switch to the Spanish labels.
- Ads text assumes the ads SDK starts only on the first rewarded-offer tap (phase-4.md 4C acceptance criterion). If that changes, rewrite sections 2 and 8.
- Every [CHECK] is something to confirm before publishing (usually: "is this exactly how the final app works?").
- Purchases (RevenueCat + Samsung In-App Purchase on Galaxy Store, Google Play Billing on Google Play) are PLANNED for launch
  (docs/specs/galaxy-store.md first, then docs/specs/phase-4.md). Ads (AdMob) are OPTIONAL (phase 4C).
  If either is dropped, delete its section here AND in docs/store/data-safety.md.
- This one policy covers both store versions (Galaxy Store and Google Play). Publish the same text you link in
  Samsung Seller Portal, Play Console and in the app (Private Club screen + Settings). This markdown is the source;
  the /website pages are rendered from it.
-->

[English](#english) | [Español](#español)

---

## English

**Effective date:** [DATE]

Hobodoro is a focus timer for Android starring Sir Reginald, a gentleman of leisure who naps on a park bench while you work. This policy explains, in plain words, what information the app uses, why, and what choices you have.

### 1. Who we are
Hobodoro is made by **Guillermo Borges**, an independent developer in **Montevideo, Uruguay**.
Questions or requests: **[CONTACT EMAIL]**

### 2. The short version
- There is **no account and no sign-in**. We don't ask for your name, email or phone number.
- **Your progress stays on your phone:** timer sessions, tasks, stats, bottle caps, items, buddies, settings and any photo you choose as a background. We don't upload it, and we don't have a server that stores it.
- The **app blocker** (optional) checks which app is open **only during a focus session**, on your phone. It doesn't keep a history and doesn't send it anywhere.
- **Purchases** go through the store you installed Hobodoro from: **Samsung Galaxy Store** (Samsung In-App Purchase) or **Google Play**. Each time the app opens, it asks our purchase partner, RevenueCat, whether you have Pro, using a random app user ID (not your name or email). If you buy something, RevenueCat also receives the receipt, so Pro works and can be restored.
- **Ads** (optional): if you choose to watch a rewarded video, Google AdMob shows it and uses your device's advertising ID and some device information. In regions where the law requires it, free users may see Google's consent form when the app starts; the ads system itself starts only when you tap an ad offer.
- We **never sell** your personal information.

### 3. Information that stays on your phone
Hobodoro saves these things **only in the app's private storage on your device**:
- Your focus sessions, breaks, stats, tasks (with tags, due dates and subtasks), quests, achievements, goals, letters, bottle caps, items, decor, buddies and settings.
- **Background photo (Pro):** if you pick a photo as Sir Reginald's background, you choose it with Android's photo picker, and the app **copies that one photo** into its own private folder so it keeps showing. Hobodoro can't see the rest of your gallery. The copy is deleted when you go "Back to the park" or reset the app.
- **App blocker list:** the names of the apps you chose to block.

This information is **not uploaded** to us or anyone else. Because we never receive it, we can't see it, recover it or delete it for you; you control it on your phone (see section 10).

### 4. App blocker (optional, off by default)
If you turn on "Block apps while focusing", the app first shows a screen explaining exactly what it needs. Only if you tap "I agree, set it up" does anything change.
- **Usage access** (an Android special permission you turn on in your phone's Settings): lets Hobodoro see **which app is on your screen, only while a focus session is running** (including while it's paused). It stops when the session ends and never runs during breaks or when no session is on. Hobodoro uses this only to notice when you open an app from your block list, so it can send you back to the bench.
- **List of your apps:** to let you choose apps to block, Hobodoro reads the list of apps that appear in your launcher (name and package name). Only the apps you pick are saved.
- **"Display over other apps"** (optional): Android sometimes doesn't let an app come back to the front by itself. If you allow this, Hobodoro uses it **only to bring its own screen to the front** when you open a blocked app. Hobodoro doesn't draw anything on top of other apps and doesn't read their content. If you don't allow it, you get a notification instead.
- While blocking is on, Hobodoro shows a notification, so you always know it's working.
- **What happens to this information:** it is processed on your phone, in the moment. Hobodoro **doesn't keep a record** of which apps you open, and **doesn't send or share** it with anyone.
- **Turning it off:** switch the blocker off in Hobodoro's Settings at any time, and remove Usage access and "Display over other apps" in your phone's Settings.

### 5. Notifications
Hobodoro uses **local notifications** created on your phone: for example "time's up", the quiet timer note showing when Sir Reginald wakes up, and the app blocker note. They are not sent from a server, and we don't use push-notification IDs. You can turn them off in Hobodoro's Settings or in your phone's Settings.

### 6. Photos and gallery
- **Saving a wallpaper:** when you tap "Save to gallery", Hobodoro **adds** the wallpaper image you asked for to your gallery. On recent Android versions this needs no permission; on Android 10 and older, Android may ask you to allow storage access so the picture can be saved. Hobodoro doesn't read or browse your other photos. [CHECK: confirm on the next build that saving shows no permission popup.]
- **Sharing a wallpaper:** uses Android's share screen. You choose where it goes.
- **Choosing a background (Pro):** uses Android's photo picker (see section 3). Hobodoro only gets the one photo you pick.
- **Home screen widget:** shows Sir Reginald and your timer using the data already saved on your phone. Nothing is sent anywhere.

### 7. Purchases (planned at launch)
Hobodoro is free. Some optional extras ("Sir Reginald's Private Club", or Pro, and a few one-time cosmetic items) can be bought.
- **The store handles the payment.** If you installed Hobodoro from **Samsung Galaxy Store**, payments go through **Samsung In-App Purchase** with your Samsung account; Samsung's handling of your payment is covered by Samsung's privacy policy and the Galaxy Store terms [CHECK: add the link to Samsung's privacy notice]. If you installed it from **Google Play**, Google Play handles it, under the [Google Privacy Policy](https://policies.google.com/privacy) and the Google Play terms. Either way, we never see your card, PayPal or bank details.
- The Galaxy Store and Google Play versions are separate apps: purchases (and saved progress) don't move from one to the other.
- **RevenueCat** (our purchase partner): each time the app opens, it asks RevenueCat whether you have Pro, using a **random app user ID** (not your name or email). This happens for everyone, including people who never buy anything. If you buy something, RevenueCat also receives the **receipt and purchase history** (what you bought, when, whether a subscription is active), so Pro works and can be restored. It may also receive basic technical information such as device type, operating system and app version, country and IP address. [CHECK against RevenueCat's current documentation.] We use this only to unlock what you paid for, restore it on a new phone, handle trials, renewals and refunds, and see simple totals of sales. See the [RevenueCat Privacy Policy](https://www.revenuecat.com/privacy).
- You can cancel a subscription any time in the store you bought it from: in the **Galaxy Store** app (your subscriptions) or in the **Google Play** app.

### 8. Ads (optional, planned at launch)
Hobodoro offers **optional rewarded videos** to free users: you only see an ad if you choose to watch one in exchange for a small in-app bonus (for example extra bottle caps after a successful session, or a free Lost & Found Crate). There are no banner ads, no pop-up ads, and no ads during a focus session or break. **Pro members never see ads, and the ads system is never started for them.** For free users, the ads system itself starts only when you tap an ad offer.
- Ads are provided by **Google AdMob** (Google Mobile Ads SDK). To show ads, measure them and prevent fraud, Google may collect: your device's **advertising ID** and app set ID, **IP address** (which can show your approximate location), **device and app information**, **ad interactions** (for example taps and video views), and **diagnostic information** such as crash logs.
- **Consent:** where the law requires it (for example the European Economic Area, the UK and Switzerland), Hobodoro uses **Google's User Messaging Platform (UMP)** to ask for your consent before ads are personalized. Free users may see this consent form when the app starts. You can change your choice at any time and you can change your choice at any time in Hobodoro's **Settings > "Privacy choices"** (this option appears where the law requires it).
- **Your controls:** you can reset or delete your advertising ID, or opt out of personalized ads, in your phone's Settings (Google > Ads, or Privacy > Ads, depending on the phone). You can also simply never tap "watch an ad".
- More information: [How Google uses information from apps that use its services](https://policies.google.com/technologies/partner-sites) and the [Google Privacy Policy](https://policies.google.com/privacy).

### 9. What we don't do
- No account, no sign-in, no contacts, no camera, no microphone, no precise location.
- No analytics or tracking tools of our own. [CHECK: still true at launch; update if crash reporting or analytics is added.]
- We don't sell your personal information, and we don't share it except with the providers named above, for the reasons named above.

### 10. Deleting your data
- **On your phone:** use **Settings > "Reset everything"** in Hobodoro [CHECK exact label], or uninstall the app. Both erase your saved progress, tasks, stats, settings, block list and background photo copy. Clearing the app's storage in your phone's Settings does the same. This can't be undone, because we keep no copy.
- **Purchases:** your purchases stay linked to your Samsung account (Galaxy Store) or Google account (Google Play) so you can restore them. To ask RevenueCat to delete the data linked to your app user ID, email **[CONTACT EMAIL]**. Samsung and Google keep their own payment records under their policies.
- **Ads:** reset or delete your advertising ID in your phone's Settings.

### 11. Children
Hobodoro is intended for **adults (18 and over)** and is **not directed to children**. We don't knowingly collect personal information from children under 13 (or the minimum age in your country). If you think a child has given us personal information, contact **[CONTACT EMAIL]** and we will help remove it.

### 12. Security
Your saved game data stays in the app's private storage on your phone, which other apps can't read. Information sent to Samsung, Google Play, RevenueCat and Google AdMob travels **encrypted (HTTPS/TLS)**.

### 13. Your rights
Depending on where you live (for example under Uruguay's Law 18.331 on personal data protection, or the GDPR in Europe), you may have the right to access, correct or delete your personal information, or to object to its use. Because we don't hold your data on our own servers, most of it is already in your hands. For anything held by our providers, write to **[CONTACT EMAIL]** and we'll help. [CHECK with a local advisor if needed.]

### 14. Changes to this policy
If we change this policy (for example when we add new features such as cloud sync or Focus Together rooms), we will update this page and its effective date, and mention important changes in the app or in the store release notes (Galaxy Store or Google Play).

### 15. Contact
Guillermo Borges, Montevideo, Uruguay. **[CONTACT EMAIL]**

---

## Español

**Fecha de vigencia:** [DATE]

Hobodoro es un temporizador de concentración para Android protagonizado por Sir Reginald, un caballero del ocio que duerme la siesta en un banco de plaza mientras tú trabajas. Esta política explica, con palabras simples, qué información usa la aplicación, para qué y qué opciones tienes.

### 1. Quiénes somos
Hobodoro es una app de **Guillermo Borges**, desarrollador independiente en **Montevideo, Uruguay**. Por ahora la app está en inglés; abajo verás entre paréntesis el texto que aparece en pantalla.
Consultas o solicitudes: **[CONTACT EMAIL]**

### 2. En resumen
- **No hay cuenta ni inicio de sesión.** No pedimos tu nombre, correo ni teléfono.
- **Tu progreso se queda en tu teléfono:** sesiones, tareas, estadísticas, tapitas, objetos, compañeros, ajustes y cualquier foto que elijas como fondo. No lo subimos y no tenemos un servidor que lo guarde.
- El **bloqueador de apps** (opcional) revisa qué app está abierta **solo durante una sesión de concentración**, en tu teléfono. No guarda un historial ni lo envía a ningún lado.
- Las **compras** se hacen con la tienda desde la que instalaste Hobodoro: **Samsung Galaxy Store** (Samsung In-App Purchase) o **Google Play**. Cada vez que abres la app, consulta a nuestro proveedor de compras, RevenueCat, si tienes Pro, usando un identificador aleatorio (no es tu nombre ni tu correo). Si compras algo, RevenueCat también recibe el comprobante para que Pro funcione y pueda restaurarse.
- **Anuncios** (opcionales): si eliges ver un video con recompensa, Google AdMob lo muestra y usa el identificador de publicidad de tu dispositivo y algo de información del dispositivo. Donde la ley lo exige, los usuarios gratuitos pueden ver el formulario de consentimiento de Google al abrir la app; el sistema de anuncios en sí solo se inicia cuando tocas una oferta de anuncio.
- **Nunca vendemos** tu información personal.

### 3. Información que se queda en tu teléfono
Hobodoro guarda esto **solo en el almacenamiento privado de la app, en tu dispositivo**:
- Tus sesiones de concentración, descansos, estadísticas, tareas (con etiquetas, fechas y subtareas), misiones, logros, metas, cartas, tapitas, objetos, decoración, compañeros y ajustes.
- **Foto de fondo (Pro):** si eliges una foto como fondo de Sir Reginald, la seleccionas con el selector de fotos de Android y la app **copia esa única foto** en su carpeta privada para seguir mostrándola. Hobodoro no puede ver el resto de tu galería. La copia se borra cuando eliges volver al parque ("Back to the park") o reinicias la app.
- **Lista del bloqueador:** los nombres de las apps que elegiste bloquear.

Esta información **no se sube** a nuestros servidores ni a los de nadie. Como nunca la recibimos, no podemos verla, recuperarla ni borrarla por ti; tú la controlas en tu teléfono (ver sección 10).

### 4. Bloqueador de apps (opcional, apagado por defecto)
Si activas el bloqueo de apps durante la concentración ("Block apps while focusing"), la app primero muestra una pantalla que explica exactamente qué necesita. Solo si tocas "Acepto, configurarlo" ("I agree, set it up") cambia algo.
- **Acceso a datos de uso** (un permiso especial de Android que activas en los Ajustes del teléfono): permite a Hobodoro ver **qué app está en pantalla, solo mientras hay una sesión de concentración en curso** (también en pausa). Se detiene al terminar la sesión y nunca funciona durante los descansos ni cuando no hay sesión. Hobodoro lo usa solo para notar cuando abres una app de tu lista de bloqueo y llevarte de vuelta al banco.
- **Lista de tus apps:** para que elijas qué bloquear, Hobodoro lee la lista de apps que aparecen en tu pantalla de inicio (nombre y nombre de paquete). Solo se guardan las que eliges.
- **"Mostrar sobre otras apps"** (opcional): a veces Android no deja que una app vuelva sola al frente. Si lo permites, Hobodoro lo usa **solo para traer su propia pantalla al frente** cuando abres una app bloqueada. Hobodoro no dibuja nada encima de otras apps ni lee su contenido. Si no lo permites, recibes una notificación en su lugar.
- Mientras el bloqueo está activo, Hobodoro muestra una notificación para que siempre sepas que está funcionando.
- **Qué pasa con esta información:** se procesa en tu teléfono, en el momento. Hobodoro **no guarda un registro** de las apps que abres y **no lo envía ni lo comparte** con nadie.
- **Cómo apagarlo:** desactiva el bloqueador en los Ajustes de Hobodoro cuando quieras, y quita el acceso a datos de uso y "Mostrar sobre otras apps" en los Ajustes del teléfono.

### 5. Notificaciones
Hobodoro usa **notificaciones locales** creadas en tu teléfono: por ejemplo "se acabó el tiempo", la nota silenciosa con la hora en que despierta Sir Reginald y la nota del bloqueador. No se envían desde un servidor y no usamos identificadores de notificaciones push. Puedes apagarlas en los Ajustes de Hobodoro o del teléfono.

### 6. Fotos y galería
- **Guardar un fondo de pantalla:** al tocar guardar en la galería ("Save to gallery"), Hobodoro **agrega** a tu galería la imagen que pediste. En versiones recientes de Android no hace falta ningún permiso; en Android 10 o anteriores, Android puede pedirte acceso al almacenamiento para poder guardarla. Hobodoro no lee ni recorre tus otras fotos. [CHECK: confirmar en la próxima versión que guardar no muestra ningún aviso de permiso.]
- **Compartir un fondo:** usa la pantalla de compartir de Android. Tú eliges a dónde va.
- **Elegir un fondo (Pro):** usa el selector de fotos de Android (ver sección 3). Hobodoro solo recibe la foto que eliges.
- **Widget de pantalla de inicio:** muestra a Sir Reginald y tu temporizador con los datos ya guardados en tu teléfono. No se envía nada.

### 7. Compras (previstas para el lanzamiento)
Hobodoro es gratis. Algunos extras opcionales (El Club Privado de Sir Reginald, "Sir Reginald's Private Club", o Pro, y algunos objetos cosméticos de pago único) se pueden comprar.
- **La tienda procesa el pago.** Si instalaste Hobodoro desde **Samsung Galaxy Store**, el pago se hace con **Samsung In-App Purchase** y tu cuenta Samsung; el tratamiento de tu pago por parte de Samsung se rige por la política de privacidad de Samsung y los términos de Galaxy Store [CHECK: agregar el enlace al aviso de privacidad de Samsung]. Si la instalaste desde **Google Play**, lo procesa Google Play, según la [Política de Privacidad de Google](https://policies.google.com/privacy?hl=es) y los términos de Google Play. En ambos casos, nunca vemos los datos de tu tarjeta, PayPal o cuenta bancaria.
- Las versiones de Galaxy Store y de Google Play son apps separadas: las compras (y el progreso guardado) no pasan de una a la otra.
- **RevenueCat** (nuestro proveedor de compras): cada vez que abres la app, consulta a RevenueCat si tienes Pro, usando un **identificador aleatorio** (no es tu nombre ni tu correo). Esto pasa con todos, incluso con quienes nunca compran nada. Si compras algo, RevenueCat también recibe el **comprobante e historial de compras** (qué compraste, cuándo, si una suscripción está activa) para que Pro funcione y pueda restaurarse. También puede recibir información técnica básica como tipo de dispositivo, sistema operativo, versión de la app, país y dirección IP. [CHECK con la documentación actual de RevenueCat.] Lo usamos solo para desbloquear lo que pagaste, restaurarlo en un teléfono nuevo, gestionar pruebas, renovaciones y reembolsos, y ver totales simples de ventas. Ver la [Política de Privacidad de RevenueCat](https://www.revenuecat.com/privacy).
- Puedes cancelar una suscripción cuando quieras en la tienda donde la compraste: en la app **Galaxy Store** (tus suscripciones) o en la app de **Google Play**.

### 8. Anuncios (opcionales, previstos para el lanzamiento)
Hobodoro ofrece **videos con recompensa opcionales** a los usuarios gratuitos: solo ves un anuncio si eliges verlo a cambio de una pequeña bonificación dentro de la app (por ejemplo, tapitas extra después de una sesión exitosa o un Cajón de Objetos Perdidos gratis, en la app "Lost & Found Crate"). No hay banners, ni anuncios emergentes, ni anuncios durante una sesión de concentración o un descanso. **Los miembros Pro nunca ven anuncios, y el sistema de anuncios nunca se inicia para ellos.** Para los usuarios gratuitos, el sistema de anuncios en sí solo se inicia cuando tocas una oferta de anuncio.
- Los anuncios los provee **Google AdMob** (SDK de Google Mobile Ads). Para mostrarlos, medirlos y prevenir fraudes, Google puede recopilar: el **identificador de publicidad** de tu dispositivo y el ID de conjunto de apps, la **dirección IP** (que puede indicar tu ubicación aproximada), **información del dispositivo y de la app**, **interacciones con anuncios** (por ejemplo toques y reproducciones de video) e **información de diagnóstico** como registros de fallos.
- **Consentimiento:** donde la ley lo exige (por ejemplo el Espacio Económico Europeo, el Reino Unido y Suiza), Hobodoro usa la **Plataforma de Mensajes al Usuario (UMP) de Google** para pedir tu consentimiento antes de personalizar anuncios. Los usuarios gratuitos pueden ver este formulario al abrir la app. Puedes cambiar tu elección en cualquier momento en **Ajustes > Opciones de privacidad** ("Settings > Privacy choices") de Hobodoro (esta opción aparece donde la ley lo exige).
- **Tus controles:** puedes restablecer o borrar tu identificador de publicidad, o desactivar los anuncios personalizados, en los Ajustes del teléfono (Google > Anuncios, o Privacidad > Anuncios, según el teléfono). También puedes simplemente no tocar nunca "ver un anuncio".
- Más información: [Cómo usa Google la información de las apps que usan sus servicios](https://policies.google.com/technologies/partner-sites?hl=es) y la [Política de Privacidad de Google](https://policies.google.com/privacy?hl=es).

### 9. Lo que no hacemos
- Sin cuenta, sin inicio de sesión, sin contactos, sin cámara, sin micrófono, sin ubicación precisa.
- Sin herramientas propias de analítica o seguimiento. [CHECK: sigue siendo cierto al lanzar; actualizar si se agregan informes de fallos o analítica.]
- No vendemos tu información personal y no la compartimos, salvo con los proveedores nombrados arriba y para los fines indicados.

### 10. Borrar tus datos
- **En tu teléfono:** usa **Ajustes > Reiniciar todo** ("Settings > Reset everything") en Hobodoro [CHECK nombre exacto], o desinstala la app. Ambas opciones borran tu progreso, tareas, estadísticas, ajustes, lista de bloqueo y la copia de la foto de fondo. Borrar el almacenamiento de la app en los Ajustes del teléfono hace lo mismo. No se puede deshacer, porque no guardamos copias.
- **Compras:** tus compras quedan vinculadas a tu cuenta Samsung (Galaxy Store) o a tu cuenta de Google (Google Play) para que puedas restaurarlas. Para pedir que RevenueCat borre los datos ligados a tu identificador de usuario, escribe a **[CONTACT EMAIL]**. Samsung y Google conservan sus propios registros de pago según sus políticas.
- **Anuncios:** restablece o borra tu identificador de publicidad en los Ajustes del teléfono.

### 11. Niños
Hobodoro está pensada para **adultos (18 años o más)** y **no está dirigida a niños**. No recopilamos a sabiendas información personal de menores de 13 años (o de la edad mínima de tu país). Si crees que un niño nos dio información personal, escribe a **[CONTACT EMAIL]** y te ayudaremos a eliminarla.

### 12. Seguridad
Tus datos de juego quedan en el almacenamiento privado de la app en tu teléfono, que otras apps no pueden leer. La información enviada a Samsung, Google Play, RevenueCat y Google AdMob viaja **cifrada (HTTPS/TLS)**.

### 13. Tus derechos
Según dónde vivas (por ejemplo, la Ley 18.331 de Protección de Datos Personales de Uruguay o el RGPD en Europa), puedes tener derecho a acceder, corregir o borrar tu información personal, o a oponerte a su uso. Como no guardamos tus datos en servidores propios, la mayor parte ya está en tus manos. Para lo que tengan nuestros proveedores, escribe a **[CONTACT EMAIL]** y te ayudaremos. [CHECK con un asesor local si hace falta.]

### 14. Cambios en esta política
Si cambiamos esta política (por ejemplo, al agregar sincronización en la nube o salas de Focus Together), actualizaremos esta página y su fecha de vigencia, y avisaremos de los cambios importantes en la app o en las notas de versión de la tienda (Galaxy Store o Google Play).

### 15. Contacto
Guillermo Borges, Montevideo, Uruguay. **[CONTACT EMAIL]**
