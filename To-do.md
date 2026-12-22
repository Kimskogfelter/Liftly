# Liftly - Project To-Do List

---

## ⏳ PÅGÅENDE

- [ ] fixa så appen kan lanseras hos app store och andriod för att lätt laddas ner

- [ ] Bannern för aktivt pass (ActiveWorkoutBanner.jsx) – så användaren smidigt kan klicka sig tillbaka till sitt pågående pass från vilken flik som helst.

- [x] Luft mellan tabsen på Home page för iOS – synka top-padding/safe-area i Navbar, AppLayout och HomePage.

- [ ] Bakåt-navigation / swipe-historik – så en swipe bakåt stegar bakåt i appens historik i stället för att kasta ut användaren.

- [ ] Lägg till att gilla kommentarer/replies även syns som notis

- [ ] Lägg till att spara ett inlägg syns som notis??

- [ ] Undersök möjligheten att lägga till, ta bort och ersätta övningar samt lägga till/ta bort set under ett aktivt träningspass (liknande Hevy). Ändringarna ska endast påverka det aktiva passet, inte den sparade träningsrutinen. Överväg att vid avslutat pass ge användaren möjlighet att även uppdatera originalrutinen. Utvärdera behovet utifrån feedback från betatestare

- [ ] Stöd både kommatecken och punkt som decimalavskiljare vid inmatning av vikter. Säkerställ att decimalvikter sparas och beräknas korrekt i lyftvolym och träningshistorik.

- [ ] Lägg till möjlighet att bifoga en valfri låt direkt vid delning av en genomförd träningssession till flödet.

- [ ] Lägg till att kan ska kunna välja kategori när man delar ett gympass(template), men default är "training"

- [ ] Lägg till att kan ska kunna välja kategori när man delar ett AVKLARAT gympass(session), men default är "training"

- [ ] Lägg till en tredje text i `Following`-fliken (`HomePage.jsx`) för när man är inloggad men inte följer någon alls – t.ex. *"You aren't following anyone yet. Follow users to see their posts here."*

- [ ] Checklista för att stoppa skräp användare:
    - [x] Rate limiter för registrering – Stoppar överdrivna försök från samma IP-adress.
    - [x] Honeypot-fält (Steg 1) – Det enklaste och snabbaste skyddet mot standardbottar. (Rekommenderas att börja här!)
    - [x] E-postvalidering / Blockering av skräpdomäner (Steg 2) – För att stoppa tillfälliga/fejkade mailadresser.
    - [ ] Cloudflare Turnstile (Steg 3 - vid behov) – Det tunga, osynliga artilleriet om bottarna fortsätter.

---

## 🔮 FRAMTIDA / PAUSAT

- [ ] Real-time beauty/AR camera filters: Pausad tills vidare. Enkla CSS/Canvas-filter ger bara ljusjustering; riktig hudutjämning och makeup-effekter kräver Face Mesh, WebGL-shaders eller kommersiella/native SDK:er (Swift/Kotlin) som är för tunga att underhålla i nuläget.

- [ ] fixa så man kan lägga till flera spotify låtar i samma inlägg?!

- [ ] KANSKE SENARE Ändra namnet token till accessToken i både frontend och backend för bättre förståelse av vad den gör

---

## ✅ KLART

- [x] Vända inläggsordning (`.reverse()`) på profilsidan så nyaste inläggen visas överst.
- [x] Standardisera toppmarginaler och layout på Search, Saved, Category och Profile.
- [x] **All / Following Tab-meny (`Home.jsx`)**
  Fixa sticky-positionering så att flikarna inte hamnar ovanpå eller täcker inläggen vid scroll.
- [x] **Skapa inlägg (`CreatePostForm.jsx`)**
  Gör "Add photo/video"-knappen mer framträdande och centrerad överst i rutan med text.
- [x] **Bildbeskäring (`PostCard.jsx`)**
  Justera bild-höjd och `object-cover` så att vertikala bilder/videos inte beskärs för hårt i flödet.
- [x] **Egen Hashtag-sida**
  Skapa en dedikerad vy som visar alla inlägg taggade med en viss hashtag när man klickar på den.
- [x] **Träningspass & Mallar**
  - [x] Bygga funktion för att skapa och spara egna träningspass som enkelt kan plockas fram och loggas under gympasset. Namnge som "Workouts" i navmeny
- [x] **Glömt Lösenord**
  - [x] Skapa återställningsflöde med e-post/tillfällig token för lösenordsåterställning.
- [x] skapa reply schema, controller etc för kommentarer så användare kan svara på varandras kommentarer på inlägg
- [x] Lägg till en following sida som ska visa alla man följer så man lätt kan avfölja personer
- [x] Pagination & Infinite Scroll (Flöde, Profil, Kategori, Hashtag, Sparade & Sök)
  - [x] Backend: Uppdaterat samtliga post-endpoints (/posts, /posts/following, /posts/users/:userId, /posts/category, /posts/hashtag, /users/savedposts, /search) till att hantera page och limit samt returnera en enhetlig paginerad datastruktur (posts, hasMore, currentPage, totalPosts).
  - [x] Frontend: Implementerat Infinite Scroll med IntersectionObserver i PostFeed och alla tillhörande vyer (HomePage, ProfilePage, CategoryPage, HashtagPage, SavedPostsPage, SearchPage) för sömlös och prestandaoptimerad laddning på mobil och desktop.
- [x] **Backend: Refresh Tokens & Cookies**
  - [x] Installera och konfigurera `cookie-parser` i Express.
  - [x] Uppdatera `/login`-controllern att skapa `accessToken` (15m) och `refreshToken` (30d) i en `httpOnly` cookie.
  - [x] Skapa endpoint `/api/v1/users/refresh` som validerar cookien och skickar en ny `accessToken`.
- [x] **Frontend: Silent Token Refresh**
  - [x] Skapa en Axios Interceptor som fångar 401-svar i bakgrunden.
  - [x] Förnya `accessToken` automatiskt utan att användaren märker det eller blir utloggad.
- [x] Lägg till länk till instagram/tiktok/youtube ifall man vill på en användares profilsida
- [x] RENSA bort alla console.logs
- [x] fixa problemet med att man loggas ut från mobilen, har med refresh token i user controllern att göra (egen domän!!)
- [x] ordna fler under kategorier på musik, mat, träning
- [x] ändra sido scroll menyn på saved posts för mobil vyn till en drop down lista?
- [x] **Tränings- & Matdagbok**
  - [x] Utveckla loggbok där användare kan registrera daglig träning och kost/kcal/protein intag i samma vy.
- [x] dubbelkolla ifall du behöver någon del som användaren klickar i att de godkänner att deras info sparas pga GDPR när de skapar en användare ?! FIXAT med checkbox vid reg samt länk till privacy policy sida
- [x] **Recept & Mat**
  - [x] Skapa struktur och gränssnitt för att bygga egna recept (ingredienser, instruktioner, tillagningstid och makronätring).
- [x] fixa så glömt lösenord mejl skickas till alla användare inte bara mig själv! tydligen blockerat av resend under test och behöver fixa egen domän alt nå annat gratis fix
- [x] fixa kontakta oss sida så folk kan skicka in förbättringar, buggar etc till min email/egen mejl till lifly?!
- [x] lägg till antal träffar gällande posts på söksidan, saved posts, category och hashtag. tänk på pagination !!
- [x] fixa så men enklare ser att det är ett musik inlägg i post grid item
- [x] fixa att man kan klicka i avklarat träningspass på single workout page vyn, så bockas de av automatiskt i kalendern
- [x] dubbelkolla att ingen del i backend skickar med känslig information till frontend!!
- [x] se till så det syns att det är en delad kalender vy i post grid item komponenten
- [x] RENSA APPEN på test konton, onödiga kommentarer etc!!
- [x] FIXA SUPPORT MEJL?! support@liftlyfit.com via Porkbun
- [x] FIXA tillbaka knapp på privacy policy sidan då det behövs för mobiler då sidan ej kommer upp på separat flik då det öppnas direkt i appen
- [x] byt plats så add ingredient och add step när man skapar recept hamnar under varje tillagd del? blir irriterande på mobil att behöva scrolla upp varje gång man ska lägga till något nytt i receptet
- [x] redan inskrivna sociala användarnamn fylls inte i när man klickar edit profile på profilsidan FIXAT
- [x] fixa så enter och mellanslag sparas i skapta inlägg. just nu tas enters bort vilket gör att all text flyter samman och blir svårt att läsa
- [x] FIXA så användare kan redigera email, användarnamn och ändra lösenord på sina skapade användare!!
- [x] fixa ett språk filter mot fula ord?!
- [x] fixa betalplan för server via Render så den alltid är uppe
- [x] att alla delar som skapar, raderar, uppdaterar delar där de kan förekomma väntetid visar att saker laddas, tex deleting vid radering av inlägg, saving etc.. finns på create post men osäker på tex edit och delete post
- [x] FIXA så email valideras först, innan man kan ändra till en annan?? FIXAT PGA BOTTAR SÅ EMAIL MÅSTE VERIFIERAS NÄR KONTO SKAPAS
- [x] fixa så man ser total vikt man lyft under ett träningspass när passet är slutfört (som en popup) samt kunna dela passet
- [x] Live-uppdateringar via Socket.io för inlägg, likes, kommentarer och svar (med realtidsräknare och notis-highlight)
- [x] Radering av egna kommentarer och svar med diskret Delete-knapp och bekräftelsemodal
- [x] lägg till att man ser hur många som sparat ett inlägg
- [x] lägg till notis del för varje övning på workout model
- [x] lägg till timer högst upp man kan starta för varje vilo tillfälle under aktivt träningspass
- [x] kom ihåg mig bock på logga in sidan
- [x] uppdatera README.md med screenshots från de olika delarna på appen
- [x] på mobil så aktiveras inte tangentbordet direkt när man kommer till söksidan... det funkar nu när jag testar mot android telefon!!
- [x] TESTA Andriod studio, se till att live backend funkar mot android??!! via env filen och bygga variabeln mot live backend!
- [x] fixa så man får notiser i och utanför appen när något händer, tex en kommentar eller gilla markering, BÅDE webb och mobil
- [x] Synka läst-status på notiser mellan mobil och webb (uppdatera via Socket.IO)
- [x] **Push-notiser – direktnavigering vid klick (deep linking)**
  - Skicka med mål-rutt, ID:n (`postId`, `commentId`, `replyId`, `userId`) och `notificationId` i push-notisens `data`-payload från backend.
  - Lyssna på `pushNotificationActionPerformed` i Capacitor-klienten (`pushNavigation.js`).
  - Spara destinationen vid kallstart (när appen var helt stängd), navigera automatiskt via React Router så fort appen mountats och markera notisen som läst i appen.
  - Verifierat på Android (bakgrund & kallstart från notisfält) att klick på notis öppnar rätt inlägg/kommentar eller profil direkt i stället för startsidan.
- [x] **Blockera användare (Apple App Store Guideline 1.2 – UGC)**
  - **Backend (`User`-modell & endpoints):** Lägg till `blockedUsers`-array på `User`, samt `POST /api/users/:userId/block` (som även rensar ömsesidiga follows) och `DELETE /api/users/:userId/unblock` + `GET /api/users/blocked`.
  - **Flödesfiltrering:** Filtrera bort inlägg och kommentarer från blockerade användare i flödet (`getPosts`, `getFollowingPosts`, `getCategoryPosts`, `getHashtagPosts`, sökning m.m.).
  - **Frontend UI:** Lägg till *Block user* i trepunktsmenyn (`...`) på `PostCard` och på `ProfilePage` (bredvid *Report*), dölj användarens inlägg direkt i state vid blockering samt lägg till en hanteringslista för blockerade användare i inställningarna.
- [x] **Dela skapade träningspass (Workout Templates)**
  - **Namnstruktur (refaktorering):**
    - *Loggad session:* `ShareWorkoutModal.jsx` → `ShareWorkoutSessionModal.jsx` & `PostWorkoutShare.jsx` → `PostWorkoutSessionShare.jsx`
    - *Träningsmall (ny):* `ShareWorkoutTemplateModal.jsx` & `PostWorkoutTemplateShare.jsx`
  - **Opt-in delning:** Skapade pass förblir privata som standard, men användaren kan välja att dela ett pass i ett inlägg (med övningar, set, reps).
  - **Kort i flödet:** Visa en förhandsvisning av passets upplägg i inlägget (likt recept- och passlogg-korten).
  - **Spara till egna pass:** Lägg till en *"Save to my workouts"*-knapp på delade passmallar som klonar passet till den inloggade användarens egna träningspass (rensa gamla `_id`:n vid kloning).



### Apple store krav klara
- [x] 1. Innehållsmoderering (Kopplat till din fulords- och gilla-fråga!):

Apple kräver att appar som tillåter användare att generera eget innehåll (som inlägg, kommentarer och bilder) har ett system för att hantera kränkande innehåll.

Krav för att inte få nej: Du måste ha en funktion för att rapportera inlägg/användare (ReportPostModal i post components KLAR, samt ReportUserModal i user components KLAR), Utan detta blir det nästan garanterat ett nej. (Ett automatiskt fulordsfilter är ett stort plus, men rapporteringsknappen är ett absolut krav). inge fulordsfilter tillagt just nu
- [x] 2. Användarvillkor och Integritetspolicy (Terms & Privacy Policy):

Du måste ha en länk till en integritetspolicy (Privacy Policy) som förklarar vilka uppgifter ni sparar (e-post, lösenord, bilder). Den måste finnas tillgänglig både på en webbsida och i appen.

- [x] 3. Radering av konto:

Sedan några år tillbaka kräver Apple att om en app låter användare skapa ett konto, så måste det också finnas en enkel knapp inne i appen för att radera sitt konto och all sin data permanent.

- [x] 4. "Placeholder"-innehåll / Skräpdata:

Appen får inte se ut som en testprototyp fylld med "Lorem Ipsum"-texter eller buggiga element som inte fungerar när granskaren klickar runt.