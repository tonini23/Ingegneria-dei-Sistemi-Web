# Laboratorio di Sicurezza dei Sistemi e Privacy

Progetto di Secure Coding per l'esame di *Laboratorio di Sicurezza dei Sistemi e Privacy* (corso LP Tecnologie dei Sistemi Informatici), svolto da Andrea Tonini nell'anno accademico 2025–2026 a partire dal progetto di *Ingegneria dei Sistemi Web* svolto da Andrea Tonini e Lisandro Antonioli.

---

## Prerequisiti

Prima di avviare il progetto è necessario installare:
- [Node.js](https://nodejs.org/) (versione LTS ≥ 20), comprensivo di `npm`.
- MySQL / MariaDB Server.

---

## Configurazione Database e Variabili d'Ambiente

### 1. Import del database
Importare il file `backend/sql/studibo.sql` nel proprio server MySQL/MariaDB (database `studibo`).

Creare un utente MySQL dedicato con **privilegio minimo** (evitando di collegare l'applicazione come `root`):

```sql
CREATE USER IF NOT EXISTS 'studibo_app'@'localhost' IDENTIFIED BY 'ChangeMe_LocalDev_2026!';
GRANT SELECT, INSERT, UPDATE, DELETE ON `studibo`.* TO 'studibo_app'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Configurazione `backend/.env`
Copiare il template `backend/.env.example` in `backend/.env` (file escluso da Git):

```bash
cp backend/.env.example backend/.env
```

Compilare le variabili obbligatorie in `backend/.env`:
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` (credenziali dell'utente `studibo_app`).
- `JWT_SECRET`: segreto casuale di almeno **32 caratteri** (generabile con `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`). Il server applica una verifica *fail-fast* e non si avvia se il segreto manca o è troppo corto.
- `EXTERNAL_API_KEY`: chiave API del servizio esterno.

---

## Installazione

Aprire un terminale nella cartella principale del progetto ed eseguire `npm ci` (per installazioni riproducibili con verifica degli hash del lockfile):

**Backend:**
```bash
cd backend
npm ci
npm run build
```

**Frontend:**
```bash
cd ../Frontend
npm ci
```

---

## Avvio del progetto

Sono necessari due terminali distinti dalla cartella principale del progetto.

**Terminale 1 – Backend:**
```bash
cd backend
npm start
```

**Terminale 2 – Frontend:**
```bash
cd Frontend
npm run dev
```

Una volta avviati entrambi i servizi, il frontend sarà raggiungibile all'indirizzo indicato da Vite nel terminale (di default `http://localhost:5173`). Per arrestare i servizi utilizzare `CTRL + C`.

---

## Account Demo (Database `studibo.sql`)

Tutti gli account di prova utilizzano password conformi alla policy di robustezza (`≥ 16` caratteri, 2 maiuscole, 2 cifre, 2 caratteri speciali) e hash **Argon2id** (`m=19456 KiB, t=2, p=1`):

| Nome e Cognome | Matricola | Email | Ruolo | Password |
| :--- | :---: | :--- | :---: | :--- |
| Andrea Tonini | `1146765` | `andrea.tonini4@studio.unibo.it` | `admin` | `AdminStudiBO2026!!` |
| Marco Rossi | `1234567` | `marco.rossi@studio.unibo.it` | `user` | `StudenteDemo2026!!` |
| Giulia Bianchi | `2345678` | `giulia.bianchi@studio.unibo.it` | `user` | `TutorDemo2026!!@@` |
| Luca Verdi | `3456789` | `luca.verdi@studio.unibo.it` | `user` | `UtenteTest2026##!` |
| Elena Conti | `4567890` | `elena.conti@studio.unibo.it` | `user` | `ProfDemoTest2026!!` |

---

## Verifica Automatica (Security Tests e Audit)

La suite di **25 test automatici di sicurezza** in `backend/tests/security.test.ts` (eseguibile anche senza MySQL attivo) verifica che le vulnerabilità della baseline non siano più sfruttabili:

```bash
npm --prefix backend test
```

Per verificare l'assenza di vulnerabilità note nelle dipendenze:

```bash
npm run audit:backend
npm run audit:frontend
```

---

## Note

In caso di modifiche al codice TypeScript del backend, eseguire nuovamente `npm run build` in `backend/` prima di avviarlo con `npm start` (oppure usare `npm run dev` in sviluppo).
