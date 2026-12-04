# Guía para Guillermo: publicar Hobodoro en Galaxy Store

Esta guía es solo para ti: son los pasos que **el equipo no puede hacer por ti** (cuentas, identidad, dinero, claves). Los detalles técnicos están en `docs/specs/galaxy-store.md`.

**Reglas de oro**
- **Nunca pegues contraseñas ni archivos de claves privadas en el chat.** La única clave que puedes pasarle al equipo es la "public SDK key" de RevenueCat (es pública).
- Copia los IDs de productos de esta guía. **No los escribas a mano.**
- Si algo no coincide con lo que ves en pantalla (los menús cambian), saca una captura y pregunta.

---

## Paso 0. El obstáculo principal: necesitas un negocio registrado

Samsung **no deja publicar apps a una persona sin negocio registrado**, ni siquiera apps gratis. Hace falta el "Commercial Seller status" (estado de vendedor comercial), y para eso Samsung pide un **nombre de negocio registrado** más un número **D-U-N-S** (o, si no puedes conseguirlo, documentos locales del negocio). No hace falta tener una sociedad: alcanza con un negocio a tu nombre.

**Preguntas para llevarle a un contador (copiar y pegar):**
1. Quiero vender una app por internet (Samsung Galaxy Store y más adelante Google Play). Las tiendas me pagan desde el exterior. ¿Me conviene registrarme como **empresa unipersonal** (con RUT en DGI y BPS) o hay otra figura mejor (por ejemplo monotributo)?
2. ¿Cuánto cuesta por mes (BPS, DGI, contador) si al principio los ingresos son muy bajos o cero?
3. ¿Cómo se facturan y declaran los pagos que llegan de Samsung o Google desde el exterior? ¿Hay IVA o IRPF sobre exportación de servicios?
4. ¿Qué documento en **inglés** (o traducido) puedo mostrar para probar que el negocio existe?
5. ¿Me conviene cobrar a una cuenta bancaria uruguaya o a PayPal?

**Si el contador dice que es caro o lento:** avísale al equipo. Podemos abrir Google Play en paralelo (cuenta personal, sin negocio, US$25), con el mismo código.

---

## Paso 1. D-U-N-S (después de registrar el negocio)
1. El D-U-N-S es un número gratuito en EE. UU., pero **fuera de EE. UU. puede costar dinero**. Búscalo en la web de Dun & Bradstreet o en su oficina/socio local para Uruguay.
2. Pide el número **para el negocio**, con tu nombre como responsable ("Key Principal"). Samsung toma de ahí el nombre del representante: si ese campo queda vacío, la solicitud falla.
3. Escribe todo con letras normales en inglés (sin tildes ni ñ), exactamente igual que en tu cédula.
4. Si no puedes conseguir el D-U-N-S, en Seller Portal escribe al equipo de soporte y pregunta qué documentos uruguayos aceptan.

## Paso 2. Cuenta Samsung y Seller Portal
1. Crea una **cuenta Samsung** (o usa la de tu S10e) con un correo que vayas a usar siempre.
2. Entra a **seller.samsungapps.com** y regístrate en **Seller Portal**.
3. Completa el perfil **en inglés**: nombre igual al de tu cédula, país **Uruguay**.
4. Pide el **Commercial Seller Status** ("Request Commercial Seller Status"): sube el D-U-N-S o los documentos del negocio y agrega **PayPal** (lo más fácil) o una cuenta bancaria en Uruguay **a tu mismo nombre** (el país del banco tiene que ser el del perfil).
5. Espera. Puede tardar varios días; verificar el D-U-N-S y el banco puede tardar hasta 10 días hábiles cada uno. Si pasan 2-3 semanas sin respuesta, escribe al soporte de Seller Portal.
6. Opcional: la guía de RevenueCat para Galaxy sugiere mandar tu correo de vendedor al contacto de onboarding de Samsung para acelerar la aprobación (el equipo te pasa la dirección exacta).

## Paso 3. Sitio web con la política de privacidad (lo puedes hacer ya)
1. Crea una cuenta en **GitHub**.
2. Crea un repositorio llamado exactamente **`tu-usuario.github.io`** (con tu nombre de usuario).
3. El equipo te da los archivos de la carpeta `/website` y te guía en los 3 clics para activar GitHub Pages.
4. Antes de publicar, completa **[CONTACT EMAIL]** y **[DATE]** en `docs/store/privacy-policy.md` y `docs/store/terms.md`.
   **Importante: estos textos NO son asesoramiento legal.** Los escribió el equipo en lenguaje simple. Antes del lanzamiento, pídele a un abogado (o al contacto legal de tu contador) que lea los términos de uso, sobre todo reembolsos/derechos del consumidor (Ley 17.250) y ley aplicable (Uruguay), y la política de privacidad (Ley 18.331).
5. Tu dirección de política de privacidad será algo como `https://tu-usuario.github.io/privacy.html`. Esa dirección va en Seller Portal.

## Paso 4. RevenueCat (lo puedes empezar ya)
1. Crea una cuenta gratis en **revenuecat.com** y un proyecto llamado **Hobodoro**.
2. Agrega una app de tipo **Galaxy Store**: nombre "Hobodoro (Galaxy)", paquete **`com.guilleborges.hobodoro.galaxy`**.
3. Crea el entitlement **`pro`** y la offering **`default`** (el equipo te da los clics).
4. **Después de que Samsung te apruebe:** en Seller Portal crea una **cuenta de servicio** (service account) para la API [el equipo te ayuda a encontrar el menú]. En RevenueCat pega el **ID de la cuenta de servicio** y sube **tú mismo** el archivo de clave privada. Ese archivo **nunca** va al chat ni al proyecto.
5. En RevenueCat > **API keys**, copia la **public SDK key** de la app Galaxy y pásala al equipo. Va en `eas.json`, en `build.galaxy.env.EXPO_PUBLIC_RC_GALAXY_KEY`.

## Paso 5. Crear la app en Seller Portal y subir la primera versión
1. Seller Portal > **Add New App** > Android. Idioma principal: **English**. Título: **Hobodoro** (igual al nombre que aparece bajo el ícono).
2. En una terminal, dentro de la carpeta del proyecto, crea la versión para Galaxy:
   ```
   npx eas-cli@latest build -p android --profile galaxy
   ```
   Cuando termine, EAS te da un enlace para bajar el archivo **.apk**. La primera vez EAS crea una llave de firma nueva para este paquete: dile que sí, EAS la guarda.
3. Pestaña **Binary**: sube ese `.apk`. Si pregunta por 32/64 bits, elige **64-bit** (o 32/64).
4. Samsung pide subir el archivo antes de crear los productos. Esta subida no necesita revisión.

## Paso 6. Crear los productos de compra (pestaña In-App Purchase)
Crea estos cuatro con **Add New Product**, copiando los IDs:

| Product ID | Tipo | Ciclo | Precio base (USD) | Extra |
|---|---|---|---|---|
| `pro_monthly` | Subscription | Monthly | 2.99 | |
| `pro_yearly` | Subscription | Yearly | 14.99 | **Free trial: 7 days** |
| `pro_lifetime` | Item (one-time) | | 29.99 | |
| `founder_pack` | Item (one-time) | | 4.99 | En la app se llama **"Investor Pack (one-time)"** (el ID sigue siendo `founder_pack`). Se vende solo los primeros 90 días desde el lanzamiento |

1. Pon el precio base en USD y después **baja los precios de Uruguay y Latinoamérica** un 40-50% (por ejemplo el anual a unos US$7-9) [revisar las tablas de precios de Samsung].
2. Selecciona cada producto y toca **Activate**. Si no los activas, la app no los ve.
3. En RevenueCat > Product catalog > pestaña **Galaxy Store**: agrega los mismos 4 IDs. `pro_monthly` y `pro_yearly` como Subscription, `pro_lifetime` y `founder_pack` como **Non-consumable**.
4. Asigna `pro_monthly`, `pro_yearly` y `pro_lifetime` al entitlement **`pro`** y ponlos en la offering **`default`** como monthly, annual y lifetime.

## Paso 7. Probar en tu S10e (sin gastar dinero)
1. En tu perfil de Seller Portal, agrega tu cuenta Samsung (y la de amigos que ayuden) como **licensed testers**.
2. Pídele al equipo la versión de prueba (`galaxytest`, compras en modo TEST), instálala en tu S10e y sigue la lista `docs/qa/galaxy-store.md`.
3. Las compras de prueba **no funcionan en emuladores**: solo en un teléfono Galaxy real. Tu S10e sirve.

## Paso 8. Completar la ficha de la tienda y enviar
1. **App Information:** textos en inglés y español de `docs/store/galaxy-listing.md`, categoría Productivity, clasificación de edad **12** [confirmar], correo de soporte, **URL de la política de privacidad** (tu sitio web).
2. **Display:** ícono 512x512 y de 4 a 8 capturas (te las da el equipo).
3. **Data Safety:** marca "Device or other IDs" e historial de compras (las respuestas exactas están en la spec, sección 4).
4. **Países:** empieza por Uruguay, Latinoamérica y EE. UU. Para la Unión Europea Samsung pide número de registro del negocio.
5. **Precio de la app:** gratis (con compras dentro de la app).
6. Opcional: haz una **beta cerrada** con 3-5 amigos que tengan Samsung (necesitas sus correos de cuenta Samsung).
7. Pega el **comentario para los revisores** (spec, sección 4) y toca **Submit**. Si Samsung rechaza algo, pásale el mensaje al equipo.

## Después: Google Play
Cuando Galaxy esté publicado, seguimos con `docs/specs/phase-4.md`: cuenta personal de Play (US$25), versión `closedtest` con el Libro de Fundadores, 12 testers durante 14 días. Ojo: la versión de Galaxy y la de Play son **apps separadas**. Las compras y el progreso no pasan de una a la otra.
