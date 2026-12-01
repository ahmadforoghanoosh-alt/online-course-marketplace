# ADR-0013: Course categories and levels, and a professional website

- Status: accepted
- Date: 2026-12-01
- Deciders: Forogh Anoosh (Maintainer), Shabir Mohibi (Architect)

## Context
Before the final defence our teacher asked three times for a website with a high, professional design, more
courses and more buttons, like a real course platform. The old catalogue had 3 sample courses, one search box and one
button per course, so a student could not browse by topic or difficulty.

## Options considered
1. Only change the CSS. Cheap, but the catalogue still has nothing to filter by, so it can not work like a real
   platform.
2. Add categories and levels only in the JavaScript (guess them from the title). Bad: business data would live in the
   frontend, and the console and the API would not know it.
3. Add `category` and `level` to the domain `Course` (Builder with safe defaults), save them in SQLite, return them
   from the API, and build the new design on top.

## Decision
We chose option 3. `Course` has two new fields: `category` (blank means "General") and `level` (Beginner,
Intermediate or Advanced; anything else is refused). The Builder keeps old code working: a course built without them
gets the defaults, and the old five-value constructor still exists. `CourseRepository` gets the new values with
default methods for the old calls, so `CatalogService`, `CartService` and the tests that do not care stay the same.
`SqliteCourseRepository` adds the two columns to an existing database file with `ALTER TABLE` (old rows get the
defaults), so nobody loses data. New endpoints: `GET /categories` and `GET /levels`. A new empty database gets 12
sample courses in 6 categories.

The website was redesigned in the same plain HTML, CSS and JavaScript (ADR-0011, still no framework): a sticky header
with search, cart icon and badge; a hero with real numbers from the API; category chips, level filter and sorting;
course cards with a cover per category (our own SVG icons, no outside images); a details window with "Add to cart" and
"Buy now"; checkout steps and payment method cards; a student dashboard; an instructor dashboard with courses,
categories, orders and revenue; a footer; and a layout for phones. All texts from the database are still set with
`textContent`.

Photos: the hero, the instructor banner, the category tiles and every sample course have a real photo from Unsplash
(free under the Unsplash License). `scripts/download-photos.ps1` downloads them once into `src/main/resources/web/img`,
so the website also works offline; `WebFile` serves only `img/<simple-name>.jpg|png|webp`. If a photo is missing, the
page shows the category photo, and if that is missing too, the coloured cover with an icon, so nothing ever looks broken.

## Consequences
Good: the catalogue works like a real platform; filters and sorting only use data the API gives, so no rule is in the
frontend; old database files keep working.
Bad / cost: the Course record and the repositories grew; filtering is done in the browser, which is fine for a
catalogue of this size but would move to the API for thousands of courses.
