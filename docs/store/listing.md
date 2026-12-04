# Play Store listing: Hobodoro (English + Spanish)

**Character counts (Play limits: title 30, short 80, full 4000):**
| Field | English | Spanish |
|---|---|---|
| Title (recommended) | 21 | 28 |
| Short description (recommended) | 79 | 76 |
| Full description | ~3,100 | ~3,860 |
Title and short counts are exact. Full-description counts are hand counts including line breaks (±2%); the Spanish one is close to the limit, so paste it into Play Console and trust Play's counter. If it goes over, first drop the "Colecciones de temporada" bullet, then shorten the privacy paragraph's last sentence.

Owner: product-manager. Copy review: ux-microcopy-reviewer before upload. Matches `phase-4.md` (4A store prep, 18+ audience, rewarded ads, Pro).
**Rules followed:** humor rule (the joke is Sir Reginald's fake dignity and big plans, never poverty); the word "homeless" is never used, he is a "gentleman of leisure" / "park bench executive"; Play metadata policy (no "best", "#1", "free download", rankings, prices or emoji in the title; no claims we can't back; only features that ship at launch).
**Spanish:** neutral Latin American Spanish (tú), so it reads well in Uruguay and the rest of es-419. Add it in Play Console as the `es-419` translation [CHECK: also add `es-ES` with the same text if wanted]. **The app UI is English-only today**, so the Spanish text says so near the top and keeps the in-app English names in parentheses next to the Spanish ones. If Spanish UI ships (`phase-4.md` 4A, optional), remove the note and the parentheses.
**Consistent names:** mystery boxes = "Lost & Found Crate" (Cajón de Objetos Perdidos) and "Fancy Hamper" (Canasta de Lujo), as in `src/data/mystery.ts`; the bench is always "banco de plaza" in Spanish.

---

## 1. App name (max 30 characters)

| # | English | Chars | Spanish | Chars |
|---|---|---|---|---|
| **1 (recommended)** | **Hobodoro: Focus Timer** | 21 | **Hobodoro: Pomodoro y Estudio** | 28 |
| 2 | Hobodoro: Pomodoro & Focus | 26 | Hobodoro: Pomodoro y Enfoque | 28 |
| 3 | Hobodoro - Study Timer | 22 | Hobodoro: Temporizador | 22 |

Why #1: clear about what the app does, one or two keywords, no stuffing. The brand does the joking.

## 2. Short description (max 80 characters)

- **EN (recommended, 79):** `A pomodoro focus timer. Sir Reginald naps on his bench while you get work done.`
- EN alt (74): `Study timer & to-do list. You focus, Sir Reginald naps and finds you loot.`
- **ES (recommended, 76):** `Temporizador pomodoro: Sir Reginald duerme la siesta mientras te concentras.`
- ES alt (73): `Pomodoro y tareas con humor: tú te concentras, él duerme y te trae botín.`

## 3. Full description (max 4000 characters)

### English (~3,100 characters)

```
Meet Sir Reginald: gentleman of leisure, park bench executive, and the most dignified napper in the city.

Here's the deal. You focus. He naps on his bench. When your session ends, he wakes up with something he "found" on his travels. Give up early, and all he brings back is trash. He takes it personally.

Hobodoro is a pomodoro-style focus timer with a sense of humor. It helps you study, work and get things done, one session at a time.

FOCUS TIMER
• Pomodoro countdown or stopwatch mode
• "Keep going" when you're in the zone
• Short and long breaks, auto cycles
• Pause when life happens
• Strict mode: leave the app and the nap is ruined
• A quiet notification shows when Sir Reginald wakes up

TASKS
• To-do list with colored tags, due dates and subtasks
• Daily and weekly repeats
• Pick a task before you start and focus on one thing

STATS
• Focus time by day, week, month and year
• See where your time goes, by tag

REWARDS AND COLLECTING
• Earn bottle caps, Sir Reginald's preferred currency
• Sell his "finds" and decorate his corner of the park
• Mystery boxes: the Lost & Found Crate and the Fancy Hamper
• Seasonal collections
• Collect buddies: a whole circle of bench-side associates
• Daily and weekly quests in "The Business Plan"
• Achievements, a monthly goal, and a weekly letter written on finest cardboard

ON YOUR PHONE
• Home screen widget: Sir Reginald and your timer, one tap to start
• App blocker (optional): pick distracting apps, and during a focus session Hobodoro sends you back to the bench if you open one
• Turn his park scene into a phone wallpaper

PRIVACY, PLAINLY
No account and no sign-in. Your tasks, stats and progress stay on your phone. The app blocker uses Android's Usage access to see which app is open, only during a focus session, on your phone. No history is kept and nothing is sent. It can also use "Display over other apps", only to bring Hobodoro back to the front. Both are optional and explained before you turn them on. To check Pro, the app sends a random ID to our purchase partner, RevenueCat, each time it opens. Optional ads (Google AdMob) use your device's advertising ID and some device data. Details in the privacy policy.

FREE VS. PRO
Everything you need to focus is free: the timer, strict mode, breaks, tasks, stats, quests, the widget and the app blocker. Everything in the bottle-cap shop is earned by focusing. A few optional cosmetic items are sold separately.

Free users can choose to watch a short video for a small bonus, like extra caps after a good session or a free Lost & Found Crate. Never during focus, never banners, always optional.

Sir Reginald's Private Club (Pro) is for those with refined taste:
• No ads: get every video bonus instantly, no video needed
• Interactive props Sir Reginald actually uses
• Your own photo as his view
• Color palettes for the whole app
• Alternate app icons
• Wallpapers without the watermark

Subscribe monthly or yearly (with a free trial on yearly), or pay once for lifetime. Cancel anytime in Google Play.

Sir Reginald has big plans. He just needs you to focus first.
```

### Spanish (~3,860 characters)

```
Te presentamos a Sir Reginald: caballero del ocio, ejecutivo de banco de plaza y el siestero más digno de la ciudad.

Nota: por ahora la app está en inglés.

El trato es simple. Tú te concentras. Él duerme la siesta en su banco. Cuando termina tu sesión, se despierta con algo que "encontró" en sus andanzas. Si abandonas antes, solo trae basura. Y se lo toma como algo personal.

Hobodoro es un temporizador de concentración estilo pomodoro con sentido del humor. Te ayuda a estudiar, trabajar y terminar tus tareas, una sesión a la vez.

TEMPORIZADOR
• Cuenta regresiva pomodoro o modo cronómetro
• "Seguir un rato más" ("Keep going") cuando vas con buen ritmo
• Descansos cortos y largos, ciclos automáticos
• Pausa cuando la vida interrumpe
• Modo estricto ("Strict mode"): si sales de la app, se arruina la siesta
• Una notificación discreta muestra a qué hora despierta Sir Reginald

TAREAS
• Lista de pendientes con etiquetas de colores, fechas y subtareas
• Repeticiones diarias y semanales
• Elige una tarea antes de empezar y concéntrate en una sola cosa

ESTADÍSTICAS
• Tiempo de concentración por día, semana, mes y año
• Mira en qué se va tu tiempo, por etiqueta

RECOMPENSAS Y COLECCIONES
• Gana tapitas ("bottle caps"), la moneda preferida de Sir Reginald
• Vende sus "hallazgos" y decora su rincón del parque
• Cajas misteriosas: el Cajón de Objetos Perdidos ("Lost & Found Crate") y la Canasta de Lujo ("Fancy Hamper")
• Colecciones de temporada
• Colecciona compañeros ("buddies"): todo un círculo de socios del banco de plaza
• Misiones diarias y semanales en "El Plan de Negocios" ("The Business Plan")
• Logros, una meta mensual y una carta semanal escrita en el más fino cartón

EN TU TELÉFONO
• Widget de pantalla de inicio: Sir Reginald y tu temporizador, un toque para empezar
• Bloqueador de apps (opcional): elige las apps que te distraen y, durante una sesión, Hobodoro te devuelve a su banco de plaza si abres una
• Convierte su parque en fondo de pantalla

PRIVACIDAD, SIN LETRA CHICA
Sin cuenta ni inicio de sesión. Tus tareas, estadísticas y progreso se quedan en tu teléfono. El bloqueador usa el "Acceso a datos de uso" de Android para ver qué app está abierta, solo durante una sesión de concentración y en tu teléfono. No se guarda ningún historial y no se envía nada. También puede usar "Mostrar sobre otras apps", solo para traer Hobodoro de vuelta al frente. Ambos son opcionales y se explican antes de activarlos. Para saber si tienes Pro, la app envía un identificador aleatorio a nuestro proveedor de compras, RevenueCat, cada vez que se abre. Los anuncios opcionales (Google AdMob) usan el identificador de publicidad y algunos datos del dispositivo. Más detalles en la política de privacidad.

GRATIS VS. PRO
Todo lo necesario para concentrarte es gratis: temporizador, modo estricto, descansos, tareas, estadísticas, misiones, el widget y el bloqueador. Todo lo de la tienda de tapitas se gana concentrándote. Algunos objetos cosméticos opcionales se venden aparte.

Los usuarios gratuitos pueden elegir ver un video corto a cambio de una pequeña bonificación, como tapitas extra después de una buena sesión o un Cajón de Objetos Perdidos gratis. Nunca durante la concentración, nunca banners, siempre opcional.

El Club Privado de Sir Reginald ("Sir Reginald's Private Club", o Pro) es para quienes tienen gustos refinados:
• Sin anuncios: recibe las bonificaciones al instante, sin ver videos
• Objetos interactivos que Sir Reginald realmente usa
• Tu propia foto como su paisaje
• Paletas de colores para toda la app
• Íconos alternativos para la app
• Fondos de pantalla sin marca de agua

Suscríbete por mes o por año (con prueba gratis en el plan anual), o paga una sola vez de por vida. Cancela cuando quieras en Google Play.

Sir Reginald tiene grandes planes. Solo necesita que primero te concentres.
```

[CHECK before upload] English names in both descriptions must match the app's final text ("Keep going", "Strict mode", "bottle caps", "buddies", "The Business Plan", "Sir Reginald's Private Club", "Lost & Found Crate", "Fancy Hamper"). The privacy paragraph assumes the ads SDK starts only on the first rewarded-offer tap (`phase-4.md` 4C acceptance criterion). Paste into Play Console to confirm the character count (Play counts, not us).

## 4. Screenshot captions (short text on top of each screenshot)

| # | Screen | English | Spanish |
|---|---|---|---|
| 1 | Bench, focus running | You focus. He naps. Everyone wins. | Tú te concentras. Él duerme. Todos ganan. |
| 2 | Reward modal | Finish a session, get his "finds" | Termina una sesión y recibe sus "hallazgos" |
| 3 | Tasks | Tasks with tags, dates and subtasks | Tareas con etiquetas, fechas y subtareas |
| 4 | Log / stats | See where your focus time goes | Mira a dónde va tu tiempo |
| 5 | Spot, decorated | Decorate his corner of the park | Decora su rincón del parque |
| 6 | Business Plan (quests) | Daily quests for a man of ambition | Misiones diarias para un hombre ambicioso |
| 7 | Buddies | Collect his bench-side associates | Colecciona a sus socios del banco de plaza |
| 8 | Widget + blocker | Widget and app blocker keep you on track | Widget y bloqueador para no distraerte |

Order matters: the first 3 are seen most. Screenshots must show the real app (provisional art is fine; the app shows English, which matches the Spanish listing note).

## 5. Keywords (woven in naturally, no keyword list in the text)
English: pomodoro, focus timer, study timer, productivity, to-do list, tasks, concentration.
Spanish: pomodoro, temporizador, concentración, estudio, productividad, tareas.
Already used above in normal sentences. Don't add more repetitions; Play penalizes stuffing.

## 6. Category and tags
- **Category: Productivity.** (Not "Games": the timer is the core; the game layer supports it.)
- Tags (Play Console > Store settings, pick up to 5) [CHECK the available list]: Productivity, Time management / Timer, To-do list, Study, Habit tracker.
- Contact details: email [CONTACT EMAIL], website = the GitHub Pages site (needed for `app-ads.txt`), privacy policy URL = the published `docs/store/privacy-policy.md`.

## 7. Content rating and audience notes
- **IARC questionnaire answers (expected):** category "Utility, productivity, communication or other"; no violence, no blood, no sexual content, no bad language, no drugs/alcohol/tobacco references, no gambling with real money; **no user-to-user interaction** at launch (Focus Together comes later and changes this); **shares location: no** (we don't); **digital purchases: yes**; **contains ads: yes**.
  - Cartoon humor only. Mystery boxes (Lost & Found Crate, Fancy Hamper) are bought with **earned bottle caps**, and the Lost & Found Crate can also come from a rewarded video; **never real money**: answer "no" to real-money random items [CHECK the exact IARC wording on randomized items].
  - Expected result: Everyone / PEGI 3 / ESRB-like "E" [CHECK, decided by IARC].
- **Target audience: 18+ only** (decision in `phase-4.md`). Answer "No" to "could the app unintentionally appeal to children?" only if honest; the cartoon style might lead Google to ask. Prepared answer: "Hobodoro is a productivity tool for adult students and workers; the store listing, text and features (tasks, stats, subscriptions) are aimed at adults."
- **Humor check:** none of the store text jokes about poverty, hunger, cold, addiction or begging. The joke is his self-importance ("executive", "associates", "finest cardboard", "refined taste").
