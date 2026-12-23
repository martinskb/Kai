**English** | [Português](README.pt-BR.md)

<p align="center"><img src="docs/imagens/capa.webp" alt="Kai: the home screen on a computer and a question on a phone"></p>

<p align="center">
  Public-service exams, college, a language, a certification. You say what you want to study,<br>
  and Kai brings the material, questions, review and calendar into one place.<br>
  <sub>The app's interface is in Portuguese.</sub>
</p>

<p align="center">
  <a href="#study">Study</a> &nbsp;&nbsp;
  <a href="#plan">Plan</a> &nbsp;&nbsp;
  <a href="#send-material">Send material</a> &nbsp;&nbsp;
  <a href="#assistants">Assistants</a> &nbsp;&nbsp;
  <a href="#your-way">Your way</a> &nbsp;&nbsp;
  <a href="#accounts-and-privacy">Accounts</a> &nbsp;&nbsp;
  <a href="#under-the-hood">Under the hood</a> &nbsp;&nbsp;
  <a href="#running-it">Running it</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-4a1220?style=flat&logo=react&logoColor=white" alt="React">
  <img src="https://img.shields.io/badge/TypeScript-4a1220?style=flat&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Vite-4a1220?style=flat&logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/Hono-4a1220?style=flat&logo=hono&logoColor=white" alt="Hono">
  <img src="https://img.shields.io/badge/Cloudflare-4a1220?style=flat&logo=cloudflare&logoColor=white" alt="Cloudflare">
  <img src="https://img.shields.io/badge/Postgres-4a1220?style=flat&logo=postgresql&logoColor=white" alt="Postgres">
  <img src="https://img.shields.io/badge/Drizzle-4a1220?style=flat&logo=drizzle&logoColor=white" alt="Drizzle">
  <img src="https://img.shields.io/badge/Gemini-4a1220?style=flat&logo=googlegemini&logoColor=white" alt="Gemini">
  <img src="https://img.shields.io/badge/MCP-4a1220?style=flat&logo=modelcontextprotocol&logoColor=white" alt="MCP">
</p>

## Study

<img src="docs/imagens/celular.webp" alt="On the phone: a study, a reading, the quick drill, a flashcard and a mock exam result">

| Feature | What it is for |
|---|---|
| **Questions** | True/false and multiple choice, with an explanation after the answer. On the computer, the full question; on the phone, a quick drill. |
| **More like these** | Asks for new questions in the examining board's style, based on the ones you already have. |
| **Readings** | Summaries by topic inside each subject, legal texts, links and YouTube videos with a lesson summary. |
| **Mock exams** | Timed and with the exam's rules, including negative marking where a wrong answer cancels a right one. Gives the score and shows how you did in each subject. |
| **Diagnostic** | A short test to know where you are starting from. |
| **Flashcards** | Every missed question becomes a card and comes back later. You can write your own too. |
| **Error notebook** | What you got wrong, together, to redo. |
| **What shows up most** | Splits questions from past exams by topic and shows the most frequent ones. |
| **Doubts** | You ask and the answer comes from your own material, with the passage it came from. |

Cards come back at increasingly longer intervals, up to 180 days. Miss it and it returns the next day. Found it hard, the interval doubles; remembered well, it triples.

## Plan

<img src="docs/imagens/planejar.webp" alt="A study path and the week's schedule">

| Feature | What it is for |
|---|---|
| **Path** | The order to study in, from the basics to what depends on them. You can change the order, and what you got wrong enters the path for review. |
| **Schedule** | You say how much time you have on each weekday. Kai distributes the study and tells you when you will finish, before or after the exam. |
| **Weight per subject** | What counts more on the exam gets more time and more questions in the mock exam. |
| **Performance** | Right, wrong and what is left, in total and per subject. |
| **Goals** | With a deadline and a numeric target, if you want. They also work for things outside studying. |
| **Exam date** | Shown on the home screen, with the days remaining. |

## Send material

Upload a PDF and Kai figures out what it is:

| If it is | Kai |
|---|---|
| **An exam** | Splits the questions and matches them with the answer key, even from another file. |
| **An exam notice** | Shows the subjects and weights for the position and builds the study: subjects, summaries and path. |
| **A book** | Splits it into chapters, to read and create questions from each. |
| **A handout, law or summary** | Keeps it for reading, asking doubts and creating questions from the text. |

Questions extracted from the PDF go through your review before entering the study.

## Assistants

Claude and ChatGPT connect to Kai through MCP and work directly in your account. You chat there, and the study shows up here right away. Everything they send carries the sender's mark, and questions wait for your review.

> Read this exam notice and set up my study, with a summary of each subject and the order to study.

<details>
<summary>What an assistant can do</summary>
<br>

| Area | What you can ask |
|---|---|
| **Studies and subjects** | Create, change name, cover, examining board, weight and exam date |
| **Material** | Upload, read, search for a passage and link to a subject |
| **Questions** | Create, view and fix those waiting for review |
| **Readings** | Write, read and edit summaries |
| **Videos** | Save a YouTube video and summarize the lesson |
| **Path and schedule** | Build, view and redo |
| **Exams** | Build mock exams and diagnostics, see the result and submit the answers you give |
| **Flashcards** | Create, view and edit |
| **Goals** | Create and update |
| **Performance** | See how you are doing in each subject |
| **Delete** | Only what you ask for, with confirmation when there is something inside |

Right and wrong counts come from your answers and nobody edits them.

</details>

Without an assistant, Gemini handles PDF reading, summaries, questions and doubts.

## Your way

<img src="docs/imagens/aparencia.webp" alt="The home screen in light theme and the color wheel in the profile">

Each person picks Kai's color on a wheel, and it takes over the whole app, spreading from the button. Light and dark follow the device. On phone and computer it can be installed as an app.

The home screen phrase changes on every open: proverbs, writers, films and anime.

## Accounts and privacy

- There is no open sign-up. The administrator creates the accounts, and each person sets their own password on first access.
- Each account only sees what is its own, and a connected assistant only reaches the account of whoever connected it.
- On screen, the administrator sees name, photo and totals, and can block, change the password and delete.
- The administrator's assistant is the exception: it can read and change other people's accounts.
- Passwords are stored hashed, never as text.

## Under the hood

<details>
<summary>How the parts connect and where everything is</summary>
<br>

```mermaid
flowchart LR
  P["Phone and computer"] --> K
  A["Claude and ChatGPT"] -- "MCP with OAuth" --> K
  K["Kai on Cloudflare"] --> N[("Neon<br>Postgres")]
  K --> G["Gemini"]
```

```
src/web       screens
src/server    server, rules and assistant tools
drizzle       database changes, in order
design        icon and font
scripts       accounts, secrets and publishing
tests         tests
video         what generates the presentation video
```

On your computer, the database is a folder (PGlite). The Kai Display font was drawn for the app.

</details>

## Running it

### Install

Requires Node 22.12 or newer.

```sh
npm install
cp .env.example .env
```

In `.env`, set `BETTER_AUTH_SECRET` to a long random value (for example, the output of `openssl rand -base64 32`).

### Create an account

There is no sign-up screen. With the app closed (`conta` = account, `criar` = create):

```sh
npm run conta -- criar <username>
```

The password needs at least 8 characters. To change it: `npm run conta -- senha <username>`. To choose the administrator: `npm run conta -- admin <username>`.

### Open

```sh
npm run dev
```

Then open http://localhost:5173. To stop, `Ctrl+C`.

### Publish

The published Kai uses Cloudflare and a Neon database, separate from the one on your computer. Put the database address in `.env`, in `DATABASE_URL`.

```sh
npm run segredos                        # once: sends the secrets (running again signs everyone out)
npm run publicar                        # tests, updates the database and publishes
npm run conta -- nuvem criar <username>  # creates an account in the published app
npm run conta -- nuvem admin <username>  # chooses the administrator
```

To enable Gemini in the published app, put `GEMINI_API_KEY=` in `.env` and run `npm run segredos -- gemini`. This signs nobody out.

### Test

```sh
npm test
npm run tipos   # type check
```

### Where the data lives

In the `.dados/` folder (or the folder set in `PASTA_DADOS`).

- **Back up:** with the app closed, copy the folder outside the project, for example `mkdir -p ~/copias && cp -r .dados ~/copias/estudos-$(date +%F)`.
- **Restore:** with the app closed, move the current `.dados/` out of the way (rename or move it out) and put the copy back under the name `.dados`.
- **Before updating the project,** make a copy: the new version may change the database.
