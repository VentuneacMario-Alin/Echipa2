# Research Resource Manager – Backend

API REST (FastAPI + SQLAlchemy) pentru gestionarea resurselor de cercetare. Servește și frontend-ul static din `../frontend`.

## Instalare și rulare

```bash
# din radacina repository-ului
python -m venv backend/.venv
backend/.venv/Scripts/activate        # Windows (Linux/Mac: source backend/.venv/bin/activate)
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env  # apoi editati secretul JWT si contul de admin
```

Se pornesc două procese, în două terminale, din rădăcina repository-ului:

```bash
# 1) Backend (API) – http://localhost:8080
python -m uvicorn backend.main:app --reload --port 8080

# 2) Frontend (fisiere statice) – http://localhost:8000
python -m http.server 8000 --directory frontend
```

Deschideți http://localhost:8000 în browser. Frontend-ul apelează API-ul pe același host, portul 8080
(folosiți fie `localhost`, fie `127.0.0.1` în ambele locuri, nu amestecat). Documentația Swagger este la
http://localhost:8080/docs, iar verificarea stării la `/health`.
Baza de date implicită este SQLite (`research_resources.db`), creată automat la prima pornire, împreună cu tipurile de resurse și categoriile inițiale.

## Date demonstrative

Din rădăcina repository-ului, setează parolele conturilor demo și rulează seed-ul:

```powershell
$env:SEED_ADMIN_PASSWORD = "o-parola-admin-de-cel-putin-8-caractere"
$env:SEED_EDITOR_PASSWORD = "o-parola-editor-de-cel-putin-8-caractere"
$env:SEED_CLIENT_PASSWORD = "o-parola-client-de-cel-putin-8-caractere"
python -m backend.seed
```

Scriptul creează conturile `admin.demo@example.com`, `editor.demo@example.com` și
`client.demo@example.com`, plus cel puțin 5 resurse pentru fiecare categorie și subcategorie.
Numele, descrierile și metadatele demo sunt scrise fara diacritice. Pentru emailuri diferite,
setează `SEED_ADMIN_EMAIL`, `SEED_EDITOR_EMAIL` și `SEED_CLIENT_EMAIL`. Parolele nu sunt
salvate în cod; conturile deja existente nu își schimbă parola la rerulare. Seed-ul este
idempotent: actualizează resursele și metadatele proprii, cu identificatori `DEMO-*`, dar
nu șterge și nu modifică celelalte resurse. Pentru contul admin pot fi folosite și
`ADMIN_EMAIL`/`ADMIN_PASSWORD`.
La migrare, rolurile `cititor` existente devin `client`; contul demo `reader.demo@example.com`
este redenumit `client.demo@example.com` fără schimbarea parolei, dacă noua adresă nu este deja folosită.

## Configurare (`backend/.env`)

| Variabilă | Rol |
|---|---|
| `DATABASE_URL` | Șirul de conexiune SQLAlchemy |
| `JWT_SECRET_KEY` | Secretul de semnare a sesiunii (obligatoriu de schimbat) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Durata sesiunii |
| `CORS_ORIGINS` | Originile frontend-ului permise (separate prin virgulă) |
| `COOKIE_SECURE` | `true` când aplicația rulează prin HTTPS |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Opționale; creează administratorul inițial la pornire |

## Roluri

- **client** (implicit la înregistrare): poate vedea, căuta, filtra și rezerva resurse; poate anula propriile rezervări.
- **editor**: în plus, adaugă/modifică/șterge resurse, categorii și tipuri.
- **admin**: în plus, administrează utilizatorii (`/users`).

## Endpoint-uri principale

| Metodă | Cale | Acces |
|---|---|---|
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | public |
| GET | `/auth/me` | autentificat |
| GET | `/resources` (`q`, `status`, `type_id`, `category_id`, `tag`, `sort`, `order`, `skip`, `limit`) | public, antet `X-Total-Count` |
| GET | `/resources/{id}` | public |
| POST / PATCH / DELETE | `/resources`, `/resources/{id}` | editor |
| GET | `/resources/catalog/types`, `/categories`, `/tags` | public |
| POST / PATCH / DELETE | `/resources/catalog/types`, `/resources/catalog/categories` | editor |
| GET / PATCH | `/users`, `/users/{id}` | admin |

Rezervările (`/resources/{id}/bookings`) sunt în afara domeniului primei versiuni, dar rămân disponibile.

## Teste

```bash
python -m unittest discover -s backend -t . -p "test_*.py"
```

Testele folosesc o bază separată (`test_rrm.db`), nu baza de date de dezvoltare.

## Stil de cod

PEP 8; linii de maximum 120 de caractere; denumiri `snake_case`; mesajele de eroare ale API-ului sunt în engleză.
