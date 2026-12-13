# StudyLens

**StudyLens** is a free all-in-one study website by **Nikith Padmanabhuni** for practice and homework — built for every student, with no signup, no ads and no paywall.

Live: https://study-lens-nikith.vercel.app/ · Portfolio: https://nikithpadmanabhuni.vercel.app/

## Features

- **Camera scanner + OCR** — capture or upload a practice question; text is read in the browser with Tesseract.js (images are never uploaded)
- **Step-by-step explanations** — built-in solvers for quadratic/linear equations, percentages and arithmetic, study guides for common concepts, and structured guidance for other questions
- **Hint ladder** — reveal one hint at a time before the full answer
- **Spaced-repetition flashcards** — SM-2 style scheduling (Again / Hard / Good / Easy), due queue, paste-to-cards, CSV import/export
- **Quiz generator** — multiple choice, fill-in-the-blank, true/false and typed recall generated locally from your own flashcards; mistakes saved to a mistake notebook
- **Notes** — searchable, tagged, templates, print revision sheet, one-tap note-to-flashcards
- **Planner** — study tasks, daily focus goal, exam countdown with revision pacing
- **Focus timer** — 15/25/45/60-minute presets linked to subjects
- **Student tools** — calculator, percentage, unit converter, marks/CGPA helper, formula sheet
- **Progress** — streaks, 14-day activity, subject focus, achievements, history
- **Private by design** — everything in `localStorage`; full JSON backup/restore and delete-all controls
- **Offline PWA** — installable; notes, cards, quizzes, planner and timer work offline after first visit
- **SEO / AEO / GEO** — metadata, JSON-LD (Person, WebSite, WebApplication, FAQ), `robots.txt`, `sitemap.xml`, `llms.txt`
- **Security headers** — CSP, HSTS, camera allowed only for the site itself

## Important limitation

StudyLens is for learning, homework and practice only. It must not be used during live examinations. It does not guarantee marks or perfect accuracy — verify important answers with a textbook, class notes or a teacher. Camera OCR needs an internet connection to load its library.

## Run locally

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/`. Camera access requires HTTPS or localhost.

## Tech

Vanilla HTML/CSS/JavaScript, Tesseract.js OCR via CDN, service worker PWA, deployed on Vercel (free tier).

made by nikith padmanabhuni


## New in Dec 2026 upgrade

- Semester packs: one-tap ML / ISS / Cloud Computing / Big Data Analytics flashcards + revision notes (40 cards)
- Interview practice: 5 daily questions with simple spoken answers, listen-aloud and save-as-flashcards
- Global search across notes, cards, tasks, history, packs and interview questions
- Dark / light mode, shareable progress text + downloadable PNG progress card
- Expanded formula sheet (ML, cloud, security, big data, SQL) and smarter note-to-flashcard parsing
