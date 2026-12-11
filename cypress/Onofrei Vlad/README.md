# Teste E2E Cypress – Onofrei Vlad

| Fișier | Test | Testiny | Jira |
|---|---|---|---|
| `login.cy.js` | Autentificare – permite conectarea și afișează dashboard-ul | TC-A02 | KAN-111 (J-144) |

## Ce verifică `login.cy.js`

Fluxul de login din frontend-ul React, de la formularul `/login` până la `/dashboard`.

1. Deschide `/login`.
2. Completează emailul `test@example.com` și parola `parola-test`, apoi trimite formularul.
3. Verifică că `POST /auth/login` primește exact `{ "email": "test@example.com", "password": "parola-test" }`.
4. Verifică redirecționarea la `/dashboard`.
5. Verifică titlul `Resursele de cercetare, într-un singur loc` și numele `Utilizator Test` în Navbar (`.nav-user-name`).

## Răspunsuri simulate (`cy.intercept`)

Backend-ul nu e folosit; testul verifică doar frontend-ul.

| Cerere | Răspuns simulat |
|---|---|
| `POST **/auth/login` | 200, `{ id: 1, name: "Utilizator Test", email: "test@example.com", role: "client", is_active: true }` |
| `GET **/resources/catalog/categories` | `[]` |
| `GET **/resources/catalog/tags` | `[]` |
| `GET /resources` (orice query) | 200, `[]`, header `x-total-count: 0` |

Pentru că login-ul e simulat, testul nu acoperă parola reală, cookie-ul de sesiune sau `GET /auth/me`. Pentru asta e nevoie de un test separat pe backend-ul real.

## Rulare

Precondiție: frontend-ul pornit pe `http://localhost:8000` (de ex. cu `run.ps1`).

```bash
npm install          # o singură dată, instalează Cypress
npm run test:e2e     # headless (cypress run)
npm run cy:open      # interfața Cypress
```

Configurare: `cypress.config.ts` (`baseUrl: http://localhost:8000`, `specPattern: cypress/Onofrei Vlad/**/*.cy.js`, `supportFile: false`).
