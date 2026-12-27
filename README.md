# Studeerklas

Een studeerspel in 3D: maak een mannetje, studeer samen in één klas, verdien munten en richt je huis in. In de klaschat kan iedereen één bericht per 5 minuten sturen; de database bewaakt dat. Iedereen met de link zit in dezelfde klas. De rustige modus toont alleen een timer. Geen buildstap en geen pakketten.

- `npm start` opent de app op http://localhost:3000, `npm test` draait de tests voor tijd, munten en meubels.
- `node test/app.mjs` loopt door alle schermen en heeft Playwright nodig. `node test/online.mjs` test twee spelers tegen de emulators van Firebase.

## Online zetten voor vrienden

1. Neem een Firebase-project met Realtime Database, en zet bij Authentication aanmelden met e-mail en wachtwoord aan.
2. Zet het blok `studeer` uit `database.rules.json` bij de regels van de database. Staan er al regels, voeg het dan toe naast de rest.
3. Vul de gegevens van je web-app in `src/config.js` in. Staat daar `null`, dan werkt de app alleen voor jezelf, zonder klas.

Het café en de bibliotheek zijn gebouwd maar staan uit. Zet ze aan in `OPEN` in `src/study.js`.

## Opbouw

| Bestand | Rol |
| --- | --- |
| `src/study.js` | Tijd, munten, ranglijst en stoelen, zonder scherm |
| `src/items.js` | Kleren, emotes en meubels met hun prijs |
| `src/walk.js` | De looproute van de deur naar een stoel |
| `src/kit.js`, `src/avatar.js`, `src/furniture.js`, `src/rooms.js` | De 3D-modellen |
| `src/stage.js` | Tekenen en de regie van de camera |
| `src/net.js`, `src/config.js`, `database.rules.json` | Inloggen, bewaren en klassen via Firebase |
| `src/main.js` | De schermen |
| `sw.js`, `manifest.webmanifest` | Als app op je beginscherm, ook zonder internet. Verhoog `STORE` in `sw.js` na een wijziging in `vendor/` |
