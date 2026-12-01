# RecipeToBring – nächste Schritte

Stand: 30.11.2026 · Branch `refactor/astro-rebuild` · nichts committet

```
1 Lokal starten ─► 2 KI testen ─► 3 Committen ─► 4 Supabase ─► 5 Google-Login ─► 6 Vercel ─► 7 Live testen
   (5 Min.)          (10 Min.)      (5 Min.)       (15 Min.)      (15 Min.)          (15 Min.)    (20 Min.)
```

---

## 1. Lokal starten

Docker Desktop muss laufen.

```bash
open -a Docker
```

Das `docker`-Kommando einmalig dauerhaft in den PATH aufnehmen:

```bash
echo 'export PATH="$PATH:/Applications/Docker.app/Contents/Resources/bin"' >> ~/.zshrc && source ~/.zshrc
```

Supabase starten (Tab 1):

```bash
cd ~/Documents/github/RecipeToBring && npx supabase start
```

Dev-Server starten (Tab 2):

```bash
cd ~/Documents/github/RecipeToBring && nvm use && npm run dev
```

| Was | URL |
|---|---|
| App | http://localhost:4321 |
| Magic-Link-Mails (Mailpit) | http://127.0.0.1:54324 |
| Datenbank (Studio) | http://127.0.0.1:54323 |

Testkonten: `anna@example.test`, `ben@example.test`, `sara@example.test`. Login per Magic Link, den Link findest du in Mailpit.

---

## 2. KI-Import testen

Ohne echten Key bricht jeder Import mit «Das Rezept liess sich nicht auswerten» ab.

- [ ] Öffne `.env` und ersetze `OPENAI_API_KEY=dummy` durch deinen Key.
- [ ] Optional: Setze `YOUTUBE_API_KEY` (bessere YouTube-Beschreibungen).
- [ ] Starte den Dev-Server neu (Ctrl+C, dann `npm run dev`).
- [ ] Importiere je ein Rezept:
  - Website, zum Beispiel https://www.bbcgoodfood.com/recipes/easy-pancakes
  - YouTube-Video mit Rezept in der Beschreibung
  - TikTok-Video mit Rezept in der Caption
- [ ] Prüfe auf der Detailseite: Zutaten mit Mengen, Schritte auf Deutsch, Bild.

Sag mir Bescheid, wenn der Key drin ist. Dann teste ich die drei Quellen und behebe Probleme.

---

## 3. Änderungen ansehen und committen

```bash
git status
```

```bash
git add -A && git commit -m "refactor: rebuild app on Astro with new Supabase schema"
```

```bash
git push -u origin refactor/astro-rebuild
```

`.env` und `.claude/` sind in `.gitignore` und werden nicht committet.

---

## 4. Neues Supabase-Projekt

- [ ] Gehe zu https://supabase.com/dashboard und erstelle ein neues Projekt (Region: Zürich oder Frankfurt). Notiere das Datenbank-Passwort.
- [ ] Kopiere unter **Project Settings → General** die **Project ref**.
- [ ] Verbinde das Projekt und spiele das Schema ein:

```bash
npx supabase login
```

```bash
npx supabase link --project-ref <project-ref>
```

```bash
npx supabase db push
```

- [ ] Kopiere unter **Project Settings → API Keys**:
  - die **Project URL** (`https://<project-ref>.supabase.co`)
  - den **Publishable key** (`sb_publishable_…`)
- [ ] Unter **Authentication → URL Configuration**:
  - **Site URL**: deine Produktions-Domain (vorerst die Vercel-URL aus Schritt 6)
  - **Redirect URLs**:
    - `https://<deine-domain>/**`
    - `https://*-<vercel-team>.vercel.app/**`
    - `http://localhost:4321/**`
- [ ] Unter **Authentication → Emails → Magic Link** setzt du den Betreff «Dein Anmelde-Link». Als Inhalt kopierst du `supabase/templates/magic_link.html`.

---

## 5. Google-Login einrichten

- [ ] Gehe zu https://console.cloud.google.com → **APIs & Services**.
- [ ] Richte den **OAuth consent screen** ein: User Type «External», App-Name «RecipeToBring», deine E-Mail.
- [ ] Wähle **Credentials → Create credentials → OAuth client ID**:
  - Application type: **Web application**
  - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
- [ ] Kopiere Client ID und Client Secret nach Supabase: **Authentication → Sign In / Providers → Google** → aktivieren → speichern.

---

## 6. Vercel

Falls das alte Next.js-Projekt schon auf Vercel ist, nutzt du dasselbe Projekt.

- [ ] Unter **Settings → Build and Deployment**:
  - Framework Preset: **Astro**
  - Node.js Version: **24.x**
- [ ] Unter **Settings → Environment Variables** löschst du die alten Variablen:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `NEXT_PUBLIC_APP_URL`
  - `NEXT_PUBLIC_ENABLE_SW`
- [ ] Lege die neuen Variablen an (Production + Preview):

| Variable | Wert |
|---|---|
| `PUBLIC_SUPABASE_URL` | Project URL aus Schritt 4 |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key aus Schritt 4 |
| `OPENAI_API_KEY` | dein OpenAI-Key |
| `OPENAI_MODEL` | optional, Standard `gpt-5.4-mini` |
| `YOUTUBE_API_KEY` | optional |

- [ ] Deploye den Branch (Push löst ein Preview aus) und prüfe den Build-Log.
- [ ] Trage die Production-URL in Supabase als **Site URL** ein (Schritt 4).

---

## 7. Live testen

- [ ] Login mit Google
- [ ] Login mit Magic Link (echte E-Mail kommt an)
- [ ] Rezept importierenn (Website, YouTube, TikTok)
- [ ] **Bring!**: privates Rezept → Portionen ändern → «Zu Bring! hinzufügen» → Zutaten mit skalierten Mengen in der Bring!-App
- [ ] Sichtbarkeit ändern, Rezept löschen
- [ ] Freund per E-Mail einladen, Anfrage annehmen, Freunde-Rezept sichtbar
- [ ] Auf dem iPhone «Zum Home-Bildschirm» → App startet ohne Browserleiste
- [ ] Android: Link aus dem Browser «Teilen» → RecipeToBring → Import-Feld vorausgefüllt
- [ ] Lighthouse (Chrome DevTools → Lighthouse → Mobile) auf einer Rezeptseite: Performance ≥ 95, Accessibility 100

Bring! und Performance lassen sich nur hier testen. Bring! braucht eine öffentliche HTTPS-Adresse.

---

## 8. Danach

- [ ] Merge den Branch nach `main`.
- [ ] Archiviere die OpenSpec-Änderung:

```bash
npx @fission-ai/openspec archive refactor-astro-rebuild --yes
```

- [ ] Optional: offene kleine Punkte aus dem Review. Sag Bescheid, dann setze ich sie um.
  - Nach abgelaufener Session geht der Import-Link verloren.
  - `*` in der Suche wirkt als Platzhalter.
  - Sehr grosse Zeitangaben der KI begrenzen.
  - Laufzeitgrenze auf Vercel setzen.
  - Zeichensatz von Websites beachten; HTML-Entities bei TikTok und YouTube dekodieren.
  - Bring!-Links wiederverwenden statt pro Klick neu erstellen.
  - Eigene Fehlerseite (500).
  - Fehlermeldungen auf der Freunde-Seite vervollständigen.
  - Import-Zähler nach einem Fehler aktualisieren.
  - README: veralteten Satz zur Projektstruktur korrigieren.
