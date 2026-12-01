# Online Course Marketplace

> Capstone project — Application Design Based on Patterns (Design Patterns), 4th year, Information Systems.

**Team:** Forogh Anoosh (@ahmadforoghanoosh-alt), Shabir Mohibi (@Shabirsarabi)

**Roles (M1):** Forogh Anoosh: Maintainer · Shabir Mohibi: Architect

**Domain:** Instructors publish online courses, and students browse them, put them in a cart, pay with Kaspi or a bank card, get enrolled and receive a certificate when they finish.

Requirements: [docs/user-stories.md](docs/user-stories.md)

## Quick start
```bash
mvn verify                      # build + tests + coverage gate
mvn exec:java -Dexec.mainClass=kz.kaznaru.capstone.App   # or press F5 in VS Code
mvn exec:java -Dexec.mainClass=kz.kaznaru.capstone.App -Dexec.args="--memory"   # without the database
```

## Website
Start the app with `--api` (in VS Code: Run and Debug → **Run API (port 8080)**) and open **http://localhost:8080/**.
The website is plain HTML, CSS and JavaScript in `src/main/resources/web` ([ADR-0011](docs/adr/0011-website-on-top-of-the-api.md)).
It has no business rules of its own: every button calls the REST API below, so the console, the API and the website
always behave the same.

| Page | What you can do | API calls |
|---|---|---|
| Explore (catalogue) | search, filter by category and level, sort by price or title, course details, Add to cart, Buy now | `GET /courses`, `GET /categories`, `GET /levels`, `POST /cart/{id}` |
| Cart | remove, discount code, undo, pay with Kaspi or bank card | `DELETE /cart/{id}`, `POST /cart/discount`, `POST /cart/undo`, `POST /checkout` |
| My learning | my courses, certificate (Classic printable design, Text or HTML), order history | `GET /my-courses`, `POST /my-courses/{id}/certificate`, `GET /orders` |
| Teach (instructor dashboard) | courses, categories, orders and revenue at a glance; add, edit and delete courses with category and level (CRUD) | `POST`, `GET`, `PUT`, `DELETE /courses`, `GET /orders` |

Tick **Patterns** in the top right corner to see which design pattern works behind each part of the page.
The design (header with search and cart, hero, category chips, course covers, checkout steps, footer) works on
phones too ([ADR-0013](docs/adr/0013-course-categories-and-professional-website.md)). A new, empty database gets
12 sample courses in 6 categories. The photos come from [Unsplash](https://unsplash.com) (Unsplash License); run
`powershell -ExecutionPolicy Bypass -File scripts\download-photos.ps1` once to download them into
`src/main/resources/web/img`.

## REST API (second UI)
Start the same application as an HTTP API instead of the console menu ([ADR-0009](docs/adr/0009-http-api-as-second-ui.md)):
```bash
mvn exec:java -Dexec.mainClass=kz.kaznaru.capstone.App -Dexec.args="--api"   # http://localhost:8080
```
In VS Code: open Run and Debug, choose **Run API (port 8080)** and press F5.

| Method | Path | What it does |
|---|---|---|
| GET | `/courses` | all courses |
| GET | `/courses/{id}` | one course (404 if not found) |
| POST | `/courses?title=..&instructor=..&description=..&price=..` | add a course (201) |
| PUT | `/courses/{id}?title=..&instructor=..&description=..&price=..` | change a course (404 if not found) |
| DELETE | `/courses/{id}` | delete a course (404 if not found) |
| GET | `/cart` | cart with subtotal, discount and total |
| POST | `/cart/{id}` | add a course to the cart |
| DELETE | `/cart/{id}` | remove a course from the cart |
| POST | `/cart/discount?code=STUDENT10` | apply a discount code |
| POST | `/cart/undo` | undo the last cart change (Command) |
| GET | `/categories` | the categories that have courses, A to Z |
| GET | `/levels` | Beginner, Intermediate, Advanced |
| GET | `/certificate-formats` | Classic, Text, HTML |
| GET | `/payment-methods` | Kaspi, Bank card (Strategy) |
| POST | `/checkout?method=Kaspi` | pay; the receipt is printed in the server console (Observer) |
| GET | `/orders` | order history from the database (reference, total, courses) |
| GET | `/my-courses` | the student's courses |
| POST | `/my-courses/{id}/certificate?format=Text` | complete a course and get a certificate (Facade + Template Method) |

Example: `curl -X POST "http://localhost:8080/cart/1"`

## Database
Courses and paid orders are saved in a SQLite database file, `marketplace.db`, created in the project folder on the
first run (SQLite through JDBC, `SqliteCourseRepository` and `SqliteOrderRepository`). Start with `--memory` to keep
everything in memory instead. The services do not change: they only know the `CourseRepository` and `OrderRepository`
interfaces ([ADR-0004](docs/adr/0004-sqlite-course-repository.md), [ADR-0010](docs/adr/0010-save-orders-in-the-database.md)).
A paid order is saved by an Observer (`OrderHistoryService`), so after a restart the order history and "My courses" are still there.
"NOT NULL" means the column must always have a value: the database refuses a row without it.

```mermaid
erDiagram
  courses ||..o{ order_items : "was bought in"
  orders ||--|{ order_items : contains
  courses {
    INTEGER id PK
    TEXT title
    TEXT instructor
    TEXT description
    REAL price
    TEXT category
    TEXT level
  }
  orders {
    INTEGER id PK
    TEXT reference
    TEXT student
    REAL total
    TEXT paid_at
  }
  order_items {
    INTEGER id PK
    INTEGER order_id FK
    INTEGER course_id
    TEXT title
    TEXT instructor
    REAL price
  }
```

| Table `courses` | Type |
|---|---|
| id | INTEGER PRIMARY KEY AUTOINCREMENT |
| title | TEXT NOT NULL |
| instructor | TEXT NOT NULL |
| description | TEXT NOT NULL |
| price | REAL NOT NULL, CHECK (price > 0) |
| category | TEXT NOT NULL DEFAULT 'General' |
| level | TEXT NOT NULL DEFAULT 'Beginner' (Beginner, Intermediate, Advanced) |

| Table `orders` | Type |
|---|---|
| id | INTEGER PRIMARY KEY AUTOINCREMENT |
| reference | TEXT NOT NULL UNIQUE (ORD-1, ORD-2, ...) |
| student | TEXT NOT NULL |
| total | REAL NOT NULL, CHECK (total >= 0) |
| paid_at | TEXT NOT NULL, date and time of the payment |

| Table `order_items` | Type |
|---|---|
| id | INTEGER PRIMARY KEY AUTOINCREMENT |
| order_id | INTEGER NOT NULL, REFERENCES orders(id) |
| course_id | INTEGER NOT NULL |
| title, instructor | TEXT NOT NULL, copied on the day of the purchase |
| price | REAL NOT NULL, the price that was paid |

`order_items` keeps a copy of the title and price, like a real receipt: if a course is changed or deleted later, old orders stay correct.

## Architecture
Four layers ([ADR-0001](docs/adr/0001-layers-and-package-rules.md)). Arrows show "uses". The rules are checked by
`ArchitectureTest`: `domain` uses nothing else, `service` does not use `infra` or `ui`, `ui` does not use `infra`.
Only `App` (the composition root) creates the concrete `infra` classes and wires everything together.
There are two user interfaces, `ConsoleMenu` and the REST API (`ApiController`); the website runs in the browser and
only calls that API. All of them use the same services, so no business rule is written twice.

```mermaid
flowchart TB
  App["App<br/>composition root"]

  subgraph UI["ui (two user interfaces)"]
    Menu["ConsoleMenu"]
    Api["ApiController<br/>HttpApiServer, Json"]
    Web["Website<br/>HTML, CSS, JS (WebFile)"]
  end

  subgraph SERVICE["service"]
    Catalog["CatalogService"]
    CartSvc["CartService"]
    Discounts["DiscountService"]
    History["CartHistory<br/>Command: invoker"]
    Commands["CartCommand<br/>AddToCart, RemoveFromCart, ApplyDiscount<br/>Command"]
    Checkout["CheckoutService<br/>Observer: subject"]
    Learning["LearningService<br/>Facade"]
    PayStrategy["PaymentStrategy<br/>Strategy"]
    Processor["PaymentProcessor<br/>Factory Method"]
    CertGen["CertificateGenerator<br/>Template Method"]
    Enroll["EnrollmentListener<br/>Observer"]
    OrderHist["OrderHistoryService<br/>Observer: saves paid orders"]
  end

  subgraph DOMAIN["domain"]
    Cart["Cart<br/>Strategy: context"]
    Strategy["DiscountStrategy<br/>PercentDiscount, FixedAmountDiscount"]
    Course["Course<br/>Builder"]
    Order["Order, Student"]
    RepoPort["CourseRepository, OrderRepository<br/>Repository ports"]
    Gateway["PaymentGateway<br/>Adapter target"]
    Listener["OrderListener"]
  end

  subgraph INFRA["infra"]
    Repos["InMemory / Sqlite<br/>CourseRepository + OrderRepository"]
    Adapters["KaspiAdapter, CardAdapter<br/>Adapter"]
    Sdks["KaspiSdk, CardSdk<br/>vendor code"]
    Procs["KaspiPaymentProcessor<br/>CardPaymentProcessor"]
    Receipt["ConsoleReceiptNotifier<br/>Observer"]
  end

  App --> Menu & Api
  Web -->|fetch| Api
  App -.creates.-> Repos & Procs & Receipt

  Menu & Api --> Catalog & Checkout & Learning
  Menu & Api --> History
  Api --> OrderHist
  History --> Commands
  Commands --> CartSvc & Discounts & Cart
  Catalog & CartSvc --> RepoPort
  Discounts --> Cart
  Cart --> Strategy
  Checkout --> PayStrategy
  Checkout --> Listener
  Checkout --> Order
  Learning --> CertGen
  Learning --> Order
  Processor -.implements.-> PayStrategy
  Processor --> Gateway
  Enroll -.implements.-> Listener
  OrderHist -.implements.-> Listener
  OrderHist --> RepoPort

  Repos -.implements.-> RepoPort
  Repos -->|builds| Course
  Procs -.extends.-> Processor
  Procs --> Adapters
  Adapters -.implements.-> Gateway
  Adapters --> Sdks
  Receipt -.implements.-> Listener
```

| Pattern | Category | Where | Register row |
|---------|----------|-------|--------------|
| Factory Method | Creational | `PaymentProcessor` → `KaspiPaymentProcessor`, `CardPaymentProcessor` | 1 |
| Adapter | Structural | `KaspiAdapter`, `CardAdapter` → `PaymentGateway` | 2 |
| Observer | Behavioral | `CheckoutService` → `EnrollmentListener`, `ConsoleReceiptNotifier` | 3 |
| Template Method | Behavioral | `CertificateGenerator` → `TextCertificateGenerator`, `HtmlCertificateGenerator` | 4 |
| Strategy | Behavioral | `Cart` + `DiscountStrategy` → `PercentDiscount`, `FixedAmountDiscount`; `CheckoutService` + `PaymentStrategy` → Kaspi / card processors | 5 |
| Repository | Architectural | `CourseRepository` → `InMemoryCourseRepository`, `SqliteCourseRepository` | 6 |
| Facade | Structural | `LearningService` over `Student` and the certificate generators | 7 |
| Strategy + Factory Method + Adapter | Combination | the chosen `PaymentStrategy` creates its gateway (`createGateway()`), which adapts the vendor SDK | 5 + 1 + 2 |
| Builder | Creational | `Course.builder()...build()` in the repositories | 9 |
| Command | Behavioral | `CartHistory` runs and undoes `AddToCartCommand`, `RemoveFromCartCommand`, `ApplyDiscountCommand` | 8 |

## Patterns used
See [docs/PATTERN_REGISTER.md](docs/PATTERN_REGISTER.md). Decisions: [docs/adr](docs/adr).

## Team workflow
Branch per issue, pull request per branch, one teammate review before merge.
