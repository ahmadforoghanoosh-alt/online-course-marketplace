// Course Marketplace website: plain JavaScript, it only talks to our REST API (ADR-0011, ADR-0013).
"use strict";

const state = {
  courses: [], categories: [], levels: [], cart: null, myCourses: [], orders: [], formats: ["Classic"],
  filter: { category: "", level: "", sort: "relevant", text: "" },
  completed: new Set(), certificate: null,
};

// ---------- helpers ----------

/** Calls the API and returns the JSON. A 4xx answer becomes an Error with the server's message. */
async function api(method, path, params) {
  const query = params ? "?" + new URLSearchParams(params) : "";
  const response = await fetch(path + query, { method });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || "Something went wrong");
  }
  return body;
}

/** Makes an element. Text is always set with textContent, so data from the database is never run as HTML. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key === "class") node.className = value;
    else if (key.includes("-")) node.setAttribute(key, value);
    else node[key] = value;
  }
  for (const child of children) {
    if (child != null) node.append(child);
  }
  return node;
}

const $ = (id) => document.getElementById(id);
const money = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " KZT";
const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");

let toastTimer;
function toast(message, isError = false) {
  const box = $("toast");
  box.textContent = message;
  box.className = "show" + (isError ? " error" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (box.className = ""), 2800);
}

/** Runs an action; any error is shown to the user instead of breaking the page. */
async function run(action) {
  try {
    await action();
  } catch (e) {
    toast(e.message, true);
  }
}

// ---------- course covers (colour + icon per category; our own constant SVG, never data) ----------

const ICONS = {
  programming: '<path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 4l-4 16"/>',
  data: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  "web-development": '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M6 6.5h.01M9 6.5h.01"/>',
  "cloud-and-devops": '<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 10 4 4 0 0 1 18 18z"/>',
  design: '<path d="M12 19l7-7 3 3-7 7zM18 13l-1.5-7.5L2 2l3.5 14.5L13 18zM2 2l7.6 7.6"/><circle cx="11" cy="11" r="2"/>',
  business: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  general: '<path d="M2 6l10-4 10 4-10 4zM6 8v6c0 2 3 4 6 4s6-2 6-4V8"/>',
};
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const coverKey = (category) => (ICONS[slug(category)] ? slug(category) : "general");

/**
 * Course picture: the course's own photo (img/course-<title>.jpg), else its category photo (img/cat-<category>.jpg),
 * else the coloured cover with an icon. So the page always looks complete, even without photos.
 */
function cover(course, cls = "cover", withLabel = true) {
  const key = coverKey(course.category);
  const box = el("div", { class: cls + " c-" + key });
  const photo = el("img", { src: "img/course-" + slug(course.title) + ".jpg", alt: "", loading: "lazy" });
  photo.addEventListener("load", () => box.classList.add("has-photo"));
  photo.addEventListener("error", () => {
    if (!photo.dataset.fallback) {
      photo.dataset.fallback = "1";
      photo.src = "img/cat-" + key + ".jpg";
    } else {
      photo.remove();
    }
  });
  box.append(photo);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = ICONS[key];            // constant markup from ICONS above
  box.append(svg);
  if (withLabel) box.append(el("span", { class: "cat", textContent: course.category }));
  return box;
}

// ---------- pages ----------

function showPage(name) {
  document.querySelectorAll("[data-page]").forEach((t) => t.classList.toggle("active", t.dataset.page === name));
  document.querySelectorAll(".page").forEach((p) => p.classList.toggle("active", p.id === "page-" + name));
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (name === "learning") run(loadLearning);
  if (name === "admin") run(loadOrders);
}

// ---------- catalogue ----------

const owned = (id) => state.myCourses.some((c) => c.id === id);
const inCart = (id) => state.cart && state.cart.courses.some((c) => c.id === id);

function visibleCourses() {
  const { category, level, sort, text } = state.filter;
  const words = text.trim().toLowerCase();
  const list = state.courses.filter((c) =>
    (!category || c.category === category) &&
    (!level || c.level === level) &&
    (!words || (c.title + " " + c.instructor + " " + c.category + " " + c.description).toLowerCase().includes(words)));
  const sorters = {
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    title: (a, b) => a.title.localeCompare(b.title),
  };
  return sorters[sort] ? list.slice().sort(sorters[sort]) : list;
}

function buyButtons(c, size = "sm") {
  if (owned(c.id)) {
    return el("button", { class: "btn ghost " + size, textContent: "Go to course", onclick: () => showPage("learning") });
  }
  if (inCart(c.id)) {
    return el("button", { class: "btn ghost " + size, textContent: "In cart · View", onclick: () => showPage("cart") });
  }
  return el("button", { class: "btn primary " + size, textContent: "Add to cart",
    onclick: (e) => { e.stopPropagation(); run(() => addToCart(c.id)); } });
}

function renderChips() {
  const box = $("chips");
  box.replaceChildren();
  const counts = {};
  state.courses.forEach((c) => (counts[c.category] = (counts[c.category] || 0) + 1));
  const all = [["", "All courses", state.courses.length], ...state.categories.map((c) => [c, c, counts[c] || 0])];
  for (const [value, label, n] of all) {
    box.append(el("button", {
      class: "chip" + (state.filter.category === value ? " active" : ""),
      onclick: () => { state.filter.category = value; renderCatalogue(); },
    }, label, el("span", { class: "n", textContent: n })));
  }
}

function renderCatalogue() {
  renderChips();
  const list = visibleCourses();
  $("result-count").textContent = plural(list.length, "course") +
    (state.filter.category ? " in " + state.filter.category : "") + (state.filter.text ? " for “" + state.filter.text + "”" : "");
  const grid = $("course-grid");
  grid.replaceChildren();
  if (list.length === 0) {
    grid.append(el("div", { class: "empty" },
      el("strong", { textContent: state.courses.length ? "No course matches your search" : "No courses yet" }),
      el("span", { textContent: state.courses.length ? "Try another word or clear the filters." : "Add the first course on the Teach page." }),
      state.courses.length ? el("p", {}, el("button", { class: "btn ghost sm", textContent: "Clear filters", onclick: clearFilters })) : null));
    return;
  }
  for (const c of list) {
    const art = cover(c);
    art.addEventListener("click", () => openDetails(c));
    const title = el("h3", { textContent: c.title, onclick: () => openDetails(c) });
    grid.append(el("article", { class: "card" },
      art,
      el("div", { class: "card-body" },
        el("span", { class: "level " + c.level, textContent: c.level }),
        title,
        el("p", { class: "by", textContent: c.instructor }),
        el("p", { class: "desc", textContent: c.description }),
        el("div", { class: "card-foot" },
          el("span", { class: "price", textContent: money(c.price) }),
          el("div", { class: "card-actions" },
            el("button", { class: "btn ghost sm", textContent: "Details", onclick: () => openDetails(c) }),
            buyButtons(c))))));
  }
}

function clearFilters() {
  state.filter = { category: "", level: "", sort: "relevant", text: "" };
  $("search").value = "";
  $("filter-level").value = "";
  $("sort").value = "relevant";
  renderCatalogue();
}

function renderTiles() {
  const counts = {};
  state.courses.forEach((c) => (counts[c.category] = (counts[c.category] || 0) + 1));
  $("category-tiles").replaceChildren(...state.categories.slice(0, 6).map((cat) => {
    const tile = el("button", { class: "tile c-" + coverKey(cat), onclick: () => {
      state.filter.category = cat; renderCatalogue(); $("explore").scrollIntoView({ behavior: "smooth" });
    } });
    const photo = el("img", { src: "img/cat-" + coverKey(cat) + ".jpg", alt: "", loading: "lazy" });
    photo.addEventListener("error", () => photo.remove());
    tile.append(photo, el("span", { class: "t-text" }, el("b", { textContent: cat }), el("span", { textContent: plural(counts[cat] || 0, "course") })));
    return tile;
  }));
}

function renderStats() {
  $("mini-count").textContent = state.courses.length;
  renderTiles();
  $("stat-courses").textContent = state.courses.length;
  $("stat-categories").textContent = state.categories.length;
  $("stat-instructors").textContent = new Set(state.courses.map((c) => c.instructor)).size;
  const footer = $("footer-categories");
  footer.replaceChildren(...state.categories.slice(0, 6).map((cat) => el("li", {},
    el("a", { href: "#explore", textContent: cat, onclick: (e) => {
      e.preventDefault(); state.filter.category = cat; showPage("catalogue"); renderCatalogue();
      setTimeout(() => $("explore").scrollIntoView({ behavior: "smooth" }), 50);
    } }))));
  $("category-list").replaceChildren(...state.categories.map((cat) => el("option", { value: cat })));
}

async function loadCourses() {
  const [courses, categories] = await Promise.all([api("GET", "/courses"), api("GET", "/categories")]);
  state.courses = courses;
  state.categories = categories;
  renderStats();
  renderCatalogue();
  renderAdmin();
}

// ---------- course details ----------

function openDetails(c) {
  const box = $("d-cover");
  box.replaceWith(Object.assign(cover(c, "d-cover", false), { id: "d-cover" }));
  $("d-meta").textContent = c.category + " · " + c.level;
  $("d-title").textContent = c.title;
  $("d-instructor").textContent = "Instructor: " + c.instructor;
  $("d-description").textContent = c.description || "No description yet.";
  $("d-price").textContent = money(c.price);
  const actions = $("d-actions");
  actions.replaceChildren();
  if (owned(c.id) || inCart(c.id)) {
    actions.append(buyButtons(c, ""));
  } else {
    actions.append(
      el("button", { class: "btn ghost", textContent: "Add to cart",
        onclick: () => run(async () => { await addToCart(c.id); $("details").close(); }) }),
      el("button", { class: "btn primary", textContent: "Buy now",
        onclick: () => run(async () => { await addToCart(c.id); $("details").close(); showPage("cart"); }) }));
  }
  $("details").showModal();
}

// ---------- cart (every change is a Command on the server, so it can be undone) ----------

async function addToCart(id) {
  setCart(await api("POST", "/cart/" + id));
  const badge = $("cart-count");
  badge.classList.remove("bump");
  void badge.offsetWidth;
  badge.classList.add("bump");
  toast("Added to cart");
}

function setSteps(step) {
  [1, 2, 3].forEach((n) => {
    $("step-" + n).classList.toggle("active", n === step);
    $("step-" + n).classList.toggle("done", n < step);
  });
}

function setCart(cart) {
  state.cart = cart;
  $("cart-count").textContent = cart.courses.length;
  const items = $("cart-items");
  items.replaceChildren();
  if (cart.courses.length === 0) {
    items.append(el("li", { class: "empty" },
      el("strong", { textContent: "Your cart is empty" }),
      el("span", { textContent: "Find a course you like and add it here." }),
      el("p", {}, el("button", { class: "btn primary sm", textContent: "Explore courses", onclick: () => showPage("catalogue") }))));
  }
  for (const c of cart.courses) {
    const full = state.courses.find((x) => x.id === c.id) || { ...c, category: "General" };
    items.append(el("li", { class: "cart-item" },
      cover(full, "thumb", false),
      el("div", {}, el("h3", { textContent: c.title }), el("p", { class: "by", textContent: c.instructor })),
      el("div", { class: "right" },
        el("span", { class: "price", textContent: money(c.price) }),
        el("button", { class: "link-btn", textContent: "Remove",
          onclick: () => run(async () => setCart(await api("DELETE", "/cart/" + c.id))) }))));
  }
  $("subtotal").textContent = money(cart.subtotal);
  $("discount").textContent = cart.discount || "none";
  $("total").textContent = money(cart.total);
  $("undo").disabled = !cart.canUndo;
  $("checkout").disabled = cart.courses.length === 0;
  setSteps(cart.courses.length > 0 ? 2 : 1);
  renderCatalogue();
}

async function loadPaymentMethods() {
  const methods = await api("GET", "/payment-methods");
  $("payment-methods").replaceChildren(...methods.map((name, i) => el("label", { class: "method" },
    el("input", { type: "radio", name: "method", value: name, checked: i === 0 }),
    el("span", { class: "logo " + (name.toLowerCase().includes("kaspi") ? "kaspi" : "card"),
      textContent: name.toLowerCase().includes("kaspi") ? "kaspi" : "CARD" }),
    name)));
}

async function checkout() {
  const method = document.querySelector('input[name="method"]:checked').value;
  const result = await api("POST", "/checkout", { method });
  const box = $("checkout-result");
  if (result.status === "PAID") {
    setSteps(3);
    box.replaceChildren(el("div", { class: "result ok" },
      el("h3", { textContent: "Payment successful" }),
      el("p", { textContent: "Order " + result.order + " · " + money(result.total) + " paid with " + method + ". Your courses are ready." }),
      el("div", { class: "row-actions" },
        el("button", { class: "btn primary sm", textContent: "Go to My learning", onclick: () => showPage("learning") }),
        el("button", { class: "btn ghost sm", textContent: "Keep shopping", onclick: () => showPage("catalogue") }))));
  } else {
    box.replaceChildren(el("div", { class: "result bad", textContent: "Payment failed. Your cart is kept, please try again." }));
  }
  const cart = await api("GET", "/cart");
  setCart(cart);
  if (result.status === "PAID") setSteps(3);
  await loadLearning();
}

// ---------- my learning ----------

async function loadLearning() {
  const [mine, orders] = await Promise.all([api("GET", "/my-courses"), api("GET", "/orders")]);
  state.myCourses = mine;
  state.orders = orders;
  $("kpi-enrolled").textContent = mine.length;
  $("kpi-orders").textContent = orders.length;
  const list = $("my-courses");
  list.replaceChildren();
  if (mine.length === 0) {
    list.append(el("div", { class: "empty" },
      el("strong", { textContent: "You have no courses yet" }),
      el("span", { textContent: "Courses you buy will appear here." }),
      el("p", {}, el("button", { class: "btn primary sm", textContent: "Explore courses", onclick: () => showPage("catalogue") }))));
  }
  for (const c of mine) {
    const format = el("select", { "aria-label": "Certificate format" },
      ...state.formats.map((f) => el("option", { value: f, textContent: f })));
    const done = state.completed.has(c.id);
    list.append(el("article", { class: "learn-card" },
      cover(c, "thumb", false),
      el("div", { class: "info" },
        el("span", { class: "level " + c.level, textContent: done ? "Completed" : c.level }),
        el("h3", { textContent: c.title }),
        el("p", { class: "by", textContent: c.instructor }),
        el("div", { class: "actions" }, format,
          el("button", { class: "btn primary sm", textContent: done ? "View certificate" : "Get certificate",
            onclick: () => run(() => certificate(c.id, format.value)) })))));
  }
  const rows = $("orders");
  rows.replaceChildren();
  if (orders.length === 0) rows.append(el("tr", {}, el("td", { colSpan: 3, class: "muted", textContent: "No orders yet." })));
  for (const o of orders.slice().reverse()) {
    rows.append(el("tr", {},
      el("td", {}, el("strong", { textContent: o.reference })),
      el("td", { textContent: o.courses.map((c) => c.title).join(", ") }),
      el("td", { class: "num", textContent: money(o.total) })));
  }
  renderCatalogue();
}

async function certificate(courseId, format) {
  const result = await api("POST", "/my-courses/" + courseId + "/certificate", { format });
  state.completed.add(courseId);
  const body = $("certificate-body");
  const isPage = format !== "Text";
  if (isPage) {
    // sandbox: the certificate HTML is shown, but no script in it can run
    body.replaceChildren(el("iframe", { srcdoc: result.certificate, sandbox: "", title: "Certificate" }));
  } else {
    body.replaceChildren(el("pre", { textContent: result.certificate }));
  }
  state.certificate = { html: result.certificate, isPage };
  $("print-certificate").hidden = !isPage;
  $("certificate").showModal();
  await loadLearning();
}

/** Opens the certificate alone in a new tab, where it can be printed or saved as PDF (Ctrl+P). */
function printCertificate() {
  const file = new Blob([state.certificate.html], { type: "text/html" });
  window.open(URL.createObjectURL(file), "_blank");
}

// ---------- admin: CRUD ----------

async function loadOrders() {
  state.orders = await api("GET", "/orders");
  renderAdmin();
}

function renderAdmin() {
  $("a-courses").textContent = state.courses.length;
  $("a-categories").textContent = state.categories.length;
  $("a-orders").textContent = state.orders.length;
  $("a-revenue").textContent = money(state.orders.reduce((sum, o) => sum + o.total, 0));
  const rows = $("admin-courses");
  rows.replaceChildren();
  for (const c of state.courses) {
    const del = el("button", { class: "btn danger sm", textContent: "Delete" });
    del.onclick = () => {
      if (!del.classList.contains("sure")) {        // first click asks, second click deletes
        del.classList.add("sure");
        del.textContent = "Sure?";
        setTimeout(() => { del.classList.remove("sure"); del.textContent = "Delete"; }, 3000);
        return;
      }
      run(async () => {
        await api("DELETE", "/courses/" + c.id);
        toast("Course deleted");
        await loadCourses();
      });
    };
    rows.append(el("tr", {},
      el("td", { textContent: c.id }),
      el("td", {}, el("div", { class: "course-cell" }, cover(c, "thumb", false),
        el("div", {}, el("strong", { textContent: c.title }), el("div", { class: "by", textContent: c.instructor })))),
      el("td", { textContent: c.category }),
      el("td", {}, el("span", { class: "level " + c.level, textContent: c.level })),
      el("td", { class: "num", textContent: money(c.price) }),
      el("td", { class: "actions" }, el("button", { class: "btn ghost sm", textContent: "Edit", onclick: () => editCourse(c) }), del)));
  }
}

function editCourse(c) {
  $("course-id").value = c.id;
  $("f-title").value = c.title;
  $("f-instructor").value = c.instructor;
  $("f-category").value = c.category;
  $("f-level").value = c.level;
  $("f-description").value = c.description;
  $("f-price").value = c.price;
  $("form-title").textContent = "Edit course #" + c.id;
  $("save-course").textContent = "Save changes";
  $("cancel-edit").hidden = false;
  $("course-form").scrollIntoView({ behavior: "smooth", block: "center" });
  $("f-title").focus();
}

function resetForm() {
  $("course-form").reset();
  $("course-id").value = "";
  $("form-title").textContent = "Add a new course";
  $("save-course").textContent = "Add course";
  $("cancel-edit").hidden = true;
}

async function saveCourse(event) {
  event.preventDefault();
  const id = $("course-id").value;
  const data = {
    title: $("f-title").value.trim(),
    instructor: $("f-instructor").value.trim(),
    description: $("f-description").value.trim(),
    price: $("f-price").value,
    category: $("f-category").value.trim(),
    level: $("f-level").value,
  };
  if (id) {
    await api("PUT", "/courses/" + id, data);
    toast("Course updated");
  } else {
    await api("POST", "/courses", data);
    toast("Course added");
  }
  resetForm();
  await loadCourses();
}

// ---------- start ----------

document.querySelectorAll("[data-page]").forEach((t) => t.addEventListener("click", () => showPage(t.dataset.page)));
document.querySelectorAll("[data-go]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); showPage(a.dataset.go); }));
$("hero-explore").addEventListener("click", () => $("explore").scrollIntoView({ behavior: "smooth" }));
$("search").addEventListener("input", (e) => {
  state.filter.text = e.target.value;
  if (!$("page-catalogue").classList.contains("active")) showPage("catalogue");
  renderCatalogue();
});
$("search").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("explore").scrollIntoView({ behavior: "smooth" });
});
$("filter-level").addEventListener("change", (e) => { state.filter.level = e.target.value; renderCatalogue(); });
$("sort").addEventListener("change", (e) => { state.filter.sort = e.target.value; renderCatalogue(); });
$("show-patterns").addEventListener("change", (e) => document.body.classList.toggle("patterns", e.target.checked));
$("undo").addEventListener("click", () => run(async () => {
  const cart = await api("POST", "/cart/undo");
  toast("Undone: " + cart.undone);
  setCart(cart);
}));
$("discount-form").addEventListener("submit", (e) => {
  e.preventDefault();
  run(async () => {
    setCart(await api("POST", "/cart/discount", { code: $("discount-code").value.trim() }));
    toast("Discount applied");
  });
});
$("checkout").addEventListener("click", () => run(checkout));
$("course-form").addEventListener("submit", (e) => run(() => saveCourse(e)));
$("cancel-edit").addEventListener("click", resetForm);
$("print-certificate").addEventListener("click", printCertificate);
$("details").addEventListener("click", (e) => { if (e.target === $("details")) $("details").close(); });

run(async () => {
  const [formats, levels] = await Promise.all([api("GET", "/certificate-formats"), api("GET", "/levels")]);
  state.formats = formats;
  state.levels = levels;
  $("filter-level").append(...levels.map((l) => el("option", { value: l, textContent: l })));
  $("f-level").replaceChildren(...levels.map((l) => el("option", { value: l, textContent: l })));
  await Promise.all([loadCourses(), loadPaymentMethods(), loadLearning()]);
  setCart(await api("GET", "/cart"));
  setSteps(state.cart.courses.length ? 2 : 1);
});
