(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const today = () => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  };
  const uid = () => globalThis.crypto?.randomUUID?.() || `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const icons = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>',
    tasks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 .8.8L6 5M3.5 12l.8.8L6 11M3.5 18l.8.8L6 17"/></svg>',
    notes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3v18h18"/><path d="m8 14 4-4 4 3 5-7"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4L5.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1L9 7.4h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
    chevronLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>',
    chevronRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m5 12 4 4L19 6"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m16 4 4 4L8 20H4v-4zM14 6l4 4"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>'
  };
  const nav = [
    ["home", "Главная"], ["tasks", "Задачи"], ["notes", "Заметки"],
    ["calendar", "Календарь"], ["stats", "Статистика"], ["settings", "Настройки"]
  ];
  let data;
  let page = "home";
  let taskFilter = "all";
  let taskQuery = "";
  let noteQuery = "";
  let calendarMode = "month";
  let calendarDate = new Date(`${today()}T12:00:00`);
  let isLocked = false;
  let undoTimer;
  let lastDeleted;

  const save = async () => {
    try { await MyDayStore.save(data); }
    catch (error) { toast(error.message); }
  };
  const dateLabel = (iso, options = { day: "numeric", month: "long" }) => {
    if (!iso) return "";
    const date = new Date(`${iso}T12:00:00`);
    return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("ru-RU", options).format(date);
  };
  const dateTimeLabel = task => [dateLabel(task.date), task.time].filter(Boolean).join(" · ");
  const navItem = ([id, title]) => `<button class="nav-button ${page === id ? "active" : ""}" data-page="${id}" aria-label="${title}">${icons[id === "stats" ? "chart" : id]}<span>${title}</span></button>`;
  const addButton = (label = "Добавить задачу", action = "new-task") => `<button class="primary-button" data-action="${action}">${icons.plus}<span class="button-label">${label}</span></button>`;
  const taskCard = task => `<article class="task-card ${task.done ? "completed" : ""}" data-task="${esc(task.id)}">
    <button class="check-button ${task.done ? "checked" : ""}" data-action="toggle-task" data-id="${esc(task.id)}" aria-label="${task.done ? "Отметить невыполненной" : "Отметить выполненной"}">${task.done ? icons.check : ""}</button>
    <div class="task-main" data-action="edit-task" data-id="${esc(task.id)}">
      <div class="task-title">${esc(task.title)}</div>
      <div class="task-meta">${task.date ? `<span>${esc(dateTimeLabel(task))}</span>` : ""}${task.category ? `<span>${esc(task.category)}</span>` : ""}<span><i class="priority-dot priority-${esc(task.priority || "medium")}"></i>${esc(({ low: "Низкий", medium: "Средний", high: "Высокий" })[task.priority] || "Средний")}</span></div>
      ${task.description ? `<div class="task-description">${esc(task.description)}</div>` : ""}
    </div>
    <div class="task-actions"><button class="icon-button" data-action="edit-task" data-id="${esc(task.id)}" aria-label="Редактировать">${icons.edit}</button><button class="icon-button" data-action="delete-task" data-id="${esc(task.id)}" aria-label="Удалить">${icons.trash}</button></div>
  </article>`;
  const empty = (title, text = "") => `<div class="empty-state"><strong>${title}</strong>${text}</div>`;
  const sectionHeading = (title, action = "") => `<div class="section-heading"><h2>${title}</h2>${action}</div>`;

  function render() {
    document.documentElement.dataset.theme = data?.settings?.theme || "light";
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = data.settings.theme === "dark" ? "#151518" : "#f5f5f7";
    if (isLocked) return renderLock();
    const app = $("#app");
    app.innerHTML = `<div class="app-shell">
      <aside class="sidebar">
        <div class="brand"><span class="brand-mark">${icons.check}</span>Мой день</div>
        <nav class="nav-list" aria-label="Основная навигация">${nav.map(navItem).join("")}</nav>
        <div class="sidebar-bottom"><div class="privacy-note">Ваши записи хранятся только на этом устройстве.</div></div>
      </aside>
      <main class="main-area">${renderPage()}</main>
      <nav class="mobile-nav" aria-label="Основная навигация">${nav.filter(([id]) => id !== "settings").map(navItem).join("")}</nav>
    </div>`;
  }

  function renderHeader(eyebrow, title, action = "") {
    return `<header class="topline"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1></div><div class="header-actions">${action}<button class="icon-button" data-page="settings" aria-label="Настройки">${icons.settings}</button></div></header>`;
  }

  function renderPage() {
    if (page === "home") return renderHome();
    if (page === "tasks") return renderTasks();
    if (page === "notes") return renderNotes();
    if (page === "calendar") return renderCalendar();
    if (page === "stats") return renderStats();
    return renderSettings();
  }

  function renderHome() {
    const dayTasks = data.tasks.filter(task => task.date === today());
    const overdue = data.tasks.filter(task => !task.done && task.date && task.date < today()).sort((a, b) => a.date.localeCompare(b.date));
    const pending = dayTasks.filter(task => !task.done).sort(sortTasks);
    const done = dayTasks.filter(task => task.done).sort(sortTasks);
    const dateText = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
    const hour = new Date().getHours();
    const greeting = hour < 5 ? "Доброй ночи" : hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер";
    return `${renderHeader("Личное пространство", greeting, addButton())}
      <section class="welcome-card"><div><h2>${dateText.charAt(0).toUpperCase() + dateText.slice(1)}</h2><p>Пусть сегодня получится всё важное.</p></div><div class="welcome-art" aria-hidden="true">${icons.calendar}</div></section>
      <section class="stats-grid">
        <div class="stat-card"><span class="stat-value">${dayTasks.length}</span><span class="stat-label">Задач на сегодня</span></div>
        <div class="stat-card"><span class="stat-value">${done.length}</span><span class="stat-label">Выполнено</span></div>
        <div class="stat-card"><span class="stat-value">${pending.length}</span><span class="stat-label">Осталось</span></div>
      </section>
      ${overdue.length ? `${sectionHeading("Просроченные")}<div class="task-list">${overdue.map(taskCard).join("")}</div>` : ""}
      ${sectionHeading("Мои задачи на сегодня", addButton("Добавить", "new-task"))}
      <div class="task-list">${pending.length ? pending.map(taskCard).join("") : empty("План свободен", "Добавьте задачу, чтобы ничего не забыть.")}</div>
      ${done.length ? `${sectionHeading("Уже выполнено")}<div class="task-list">${done.map(taskCard).join("")}</div>` : ""}`;
  }

  function sortTasks(a, b) {
    const priority = { high: 0, medium: 1, low: 2 };
    return (a.time || "99:99").localeCompare(b.time || "99:99")
      || (priority[a.priority || "medium"] - priority[b.priority || "medium"])
      || a.title.localeCompare(b.title, "ru");
  }

  function renderTasks() {
    let tasks = [...data.tasks];
    if (taskFilter === "today") tasks = tasks.filter(task => task.date === today());
    if (taskFilter === "upcoming") tasks = tasks.filter(task => !task.done && task.date >= today());
    if (taskFilter === "overdue") tasks = tasks.filter(task => !task.done && task.date && task.date < today());
    if (taskFilter === "completed") tasks = tasks.filter(task => task.done);
    if (taskQuery) tasks = tasks.filter(task => `${task.title} ${task.description} ${task.category}`.toLocaleLowerCase("ru").includes(taskQuery.toLocaleLowerCase("ru")));
    tasks.sort((a, b) => {
      if (taskFilter === "completed") return (b.completedAt || "").localeCompare(a.completedAt || "");
      return (a.date || "9999").localeCompare(b.date || "9999") || sortTasks(a, b);
    });
    const labels = [["all", "Все"], ["today", "Сегодня"], ["upcoming", "Предстоящие"], ["overdue", "Просроченные"], ["completed", "История выполненных"]];
    return `${renderHeader("Планирование", "Задачи", addButton())}
      <div class="toolbar"><div class="search-wrap">${icons.search}<input class="search-input" type="search" placeholder="Поиск задач" aria-label="Поиск задач" value="${esc(taskQuery)}" data-search="tasks"></div></div>
      <div class="filter-row">${labels.map(([id, label]) => `<button class="filter-chip ${taskFilter === id ? "active" : ""}" data-filter="${id}">${label}</button>`).join("")}</div>
      ${tasks.length ? `<div class="task-list">${tasks.map(taskCard).join("")}</div>` : empty("Ничего не найдено", "Попробуйте изменить поиск или фильтр.")}`;
  }

  function renderNotes() {
    const notes = [...data.notes].filter(note => `${note.title} ${note.body}`.toLocaleLowerCase("ru").includes(noteQuery.toLocaleLowerCase("ru")))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    return `${renderHeader("Идеи и мысли", "Заметки", addButton("Новая заметка", "new-note"))}
      <div class="toolbar"><div class="search-wrap">${icons.search}<input class="search-input" type="search" placeholder="Поиск заметок" aria-label="Поиск заметок" value="${esc(noteQuery)}" data-search="notes"></div></div>
      ${notes.length ? `<div class="note-grid">${notes.map(note => `<article class="note-card" data-action="edit-note" data-id="${esc(note.id)}"><h3>${esc(note.title || "Без названия")}</h3><p>${esc(note.body || "Пустая заметка")}</p><div class="note-foot"><span>${esc(dateLabel((note.updatedAt || "").slice(0, 10), { day: "numeric", month: "short" }))}</span>${note.pinned ? '<span class="pin-label">Закреплена</span>' : ""}</div></article>`).join("")}</div>` : empty("Пока нет заметок", "Записывайте идеи — изменения сохраняются автоматически.")}`;
  }

  function dateAtOffset(date, offset) {
    const copy = new Date(date);
    copy.setDate(copy.getDate() + offset);
    return copy;
  }
  function isoDate(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  function renderCalendar() {
    const selected = isoDate(calendarDate);
    let start, count;
    if (calendarMode === "day") { start = new Date(calendarDate); count = 1; }
    else if (calendarMode === "week") {
      start = new Date(calendarDate);
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
      count = 7;
    } else {
      start = new Date(calendarDate.getFullYear(), calendarDate.getMonth(), 1);
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
      count = 42;
    }
    const title = calendarMode === "day" ? dateLabel(selected, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
      : calendarMode === "week" ? `${dateLabel(isoDate(start), { day: "numeric", month: "short" })} — ${dateLabel(isoDate(dateAtOffset(start, 6)), { day: "numeric", month: "short", year: "numeric" })}`
        : new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(calendarDate);
    const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
    const days = Array.from({ length: count }, (_, index) => {
      const date = dateAtOffset(start, index);
      const iso = isoDate(date);
      const has = data.tasks.some(task => task.date === iso);
      return `<button class="calendar-day ${iso === today() ? "today" : ""} ${iso === selected ? "selected" : ""} ${date.getMonth() !== calendarDate.getMonth() && calendarMode === "month" ? "outside" : ""}" data-date="${iso}"><span class="day-number">${date.getDate()}</span><span class="day-dots">${has ? "<i></i>" : ""}</span></button>`;
    }).join("");
    const selectedTasks = data.tasks.filter(task => task.date === selected).sort(sortTasks);
    return `${renderHeader("Планирование", "Календарь", addButton())}
      <section class="calendar-card"><div class="calendar-toolbar"><div class="calendar-nav"><button class="icon-button" data-action="calendar-prev" aria-label="Назад">${icons.chevronLeft}</button><button class="icon-button" data-action="calendar-next" aria-label="Вперёд">${icons.chevronRight}</button><h2>${esc(title)}</h2></div><div class="segmented">${[["day", "День"], ["week", "Неделя"], ["month", "Месяц"]].map(([mode, label]) => `<button class="${calendarMode === mode ? "active" : ""}" data-calendar-mode="${mode}">${label}</button>`).join("")}</div></div>
      ${calendarMode === "day" ? "" : `<div class="calendar-grid">${weekdays.map(day => `<div class="weekday">${day}</div>`).join("")}${days}</div>`}</section>
      ${sectionHeading(`Дела · ${dateLabel(selected, { day: "numeric", month: "long" })}`, addButton("Добавить", "new-task"))}
      <div class="task-list">${selectedTasks.length ? selectedTasks.map(taskCard).join("") : empty("На эту дату дел нет")}</div>`;
  }

  function renderStats() {
    const now = new Date(`${today()}T12:00:00`);
    const completed = data.tasks.filter(task => task.done && task.completedAt);
    const startWeek = new Date(now);
    startWeek.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const countSince = start => completed.filter(task => new Date(`${task.completedAt}T12:00:00`) >= start).length;
    const todayDone = completed.filter(task => task.completedAt === today()).length;
    const todayTotal = data.tasks.filter(task => task.date === today()).length;
    const percentage = todayTotal ? Math.round(todayDone / todayTotal * 100) : 0;
    const days = Array.from({ length: 30 }, (_, index) => {
      const date = dateAtOffset(now, index - 29);
      const iso = isoDate(date);
      return { iso, count: completed.filter(task => task.completedAt === iso).length };
    });
    const max = Math.max(1, ...days.map(day => day.count));
    return `${renderHeader("Ваш прогресс", "Статистика")}
      <section class="panel"><h2>Выполнение задач</h2><p>Отмеченные выполненными задачи за выбранные периоды.</p><div class="summary-row">
        <div class="summary-box"><strong>${todayDone}</strong><span>За сегодня</span></div>
        <div class="summary-box"><strong>${countSince(startWeek)}</strong><span>За неделю</span></div>
        <div class="summary-box"><strong>${countSince(startMonth)}</strong><span>За месяц</span></div>
      </div><div class="section-heading"><h3>Сегодня выполнено</h3><strong>${percentage}%</strong></div><div class="progress-track"><div style="width:${percentage}%"></div></div></section>
      <section class="panel"><h2>Последние 30 дней</h2><p>Количество завершённых задач по дням.</p><div class="chart" role="img" aria-label="График выполненных задач за 30 дней">${days.map(day => `<div class="chart-column" title="${esc(dateLabel(day.iso, { day: "numeric", month: "long" }))}: ${day.count}"><div class="chart-bar" style="height:${Math.max(day.count ? 8 : 2, day.count / max * 100)}%"></div><span class="chart-label">${day.iso.slice(8, 10)}</span></div>`).join("")}</div></section>`;
  }

  function renderSettings() {
    return `${renderHeader("Приложение", "Настройки")}
      <section class="panel"><h2>Внешний вид</h2><div class="setting-row"><div class="setting-copy"><strong>Тёмная тема</strong><span>Комфортный вид при слабом освещении</span></div><button class="toggle" role="switch" aria-checked="${data.settings.theme === "dark"}" data-action="toggle-theme" aria-label="Переключить тёмную тему"></button></div></section>
      <section class="panel"><h2>Защита</h2><p>Код-пароль блокирует интерфейс на этом устройстве. Он не шифрует данные приложения.</p><form id="pin-form"><div class="form-field"><label for="pin-input">${data.settings.pin ? "Изменить код-пароль" : "Установить код-пароль"}</label><input class="field" id="pin-input" type="password" inputmode="numeric" pattern="[0-9]{4,8}" minlength="4" maxlength="8" placeholder="От 4 до 8 цифр" autocomplete="new-password"></div><div class="header-actions"><button class="primary-button" type="submit">Сохранить код</button>${data.settings.pin ? '<button class="secondary-button" type="button" data-action="remove-pin">Отключить</button><button class="secondary-button" type="button" data-action="lock-now">Заблокировать</button>' : ""}</div></form></section>
      <section class="panel"><h2>Резервная копия</h2><p>Экспортируйте задачи и заметки в JSON-файл или восстановите данные из своей копии.</p><div class="header-actions"><button class="primary-button" data-action="export">Экспортировать JSON</button><button class="secondary-button" data-action="import">Восстановить из файла</button><input id="import-file" class="sr-only" type="file" accept="application/json,.json"></div></section>
      <section class="panel"><h2>Установка</h2><p>На iPhone откройте сайт в Safari, нажмите «Поделиться», затем «На экран Домой». Для работы без интернета один раз откройте приложение онлайн.</p><p>Все данные остаются в вашем браузере и не отправляются на сервер.</p></section>`;
  }

  function renderLock() {
    $("#app").innerHTML = `<main class="lock-screen"><form id="unlock-form" class="lock-card"><div class="brand"><span class="brand-mark">${icons.check}</span>Мой день</div><p>Введите код-пароль, чтобы продолжить</p><div class="form-field"><label class="sr-only" for="unlock-pin">Код-пароль</label><input class="field" id="unlock-pin" type="password" inputmode="numeric" pattern="[0-9]{4,8}" autocomplete="current-password" required></div><button class="primary-button" type="submit">Разблокировать</button><p class="pin-error" id="pin-error" aria-live="polite"></p></form></main>`;
    $("#unlock-pin")?.focus();
  }

  function toast(message, undo = false) {
    const el = $("#toast");
    el.innerHTML = `${esc(message)}${undo ? '<button data-action="undo-delete">Отменить</button>' : ""}`;
    el.classList.add("show");
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => el.classList.remove("show"), 4200);
  }

  function openTask(task = null, initialDate = "") {
    const editing = Boolean(task);
    const item = task || { title: "", description: "", date: initialDate || today(), time: "", category: "", priority: "medium" };
    showModal(`<form id="task-form" data-id="${editing ? esc(task.id) : ""}">
      <div class="modal-head"><h2>${editing ? "Редактировать задачу" : "Новая задача"}</h2><button class="icon-button" type="button" data-action="close-modal" aria-label="Закрыть">×</button></div>
      <div class="form-field"><label for="task-title">Название</label><input class="field" id="task-title" name="title" maxlength="160" required value="${esc(item.title)}" placeholder="Что нужно сделать?"></div>
      <div class="form-field"><label for="task-description">Описание</label><textarea class="textarea-field" id="task-description" name="description" maxlength="4000" placeholder="Подробности">${esc(item.description)}</textarea></div>
      <div class="form-grid"><div class="form-field"><label for="task-date">Дата</label><input class="field" id="task-date" name="date" type="date" value="${esc(item.date)}"></div><div class="form-field"><label for="task-time">Время</label><input class="field" id="task-time" name="time" type="time" value="${esc(item.time)}"></div>
      <div class="form-field"><label for="task-category">Категория</label><input class="field" id="task-category" name="category" maxlength="40" value="${esc(item.category)}" placeholder="Например, Работа"></div>
      <div class="form-field"><label for="task-priority">Приоритет</label><select class="select-field" id="task-priority" name="priority"><option value="low" ${item.priority === "low" ? "selected" : ""}>Низкий</option><option value="medium" ${!item.priority || item.priority === "medium" ? "selected" : ""}>Средний</option><option value="high" ${item.priority === "high" ? "selected" : ""}>Высокий</option></select></div></div>
      <div class="form-actions">${editing ? `<button class="danger-button" type="button" data-action="delete-task" data-id="${esc(task.id)}">Удалить</button>` : ""}<div class="form-actions-right"><button class="secondary-button" type="button" data-action="close-modal">Отмена</button><button class="primary-button" type="submit">${editing ? "Сохранить" : "Добавить"}</button></div></div>
    </form>`);
    $("#task-title")?.focus();
  }

  function openNote(note = null) {
    const creating = !note;
    const item = note || { id: uid(), title: "", body: "", pinned: false, updatedAt: new Date().toISOString() };
    if (creating) {
      data.notes.push(item);
      save();
    }
    showModal(`<div class="modal-head"><h2>Заметка</h2><button class="icon-button" type="button" data-action="close-modal" aria-label="Закрыть">×</button></div>
      <form id="note-form" data-id="${esc(item.id)}"><div class="form-field"><label for="note-title">Заголовок</label><input class="field" id="note-title" name="title" maxlength="120" value="${esc(item.title)}" placeholder="Без названия"></div>
      <div class="form-field"><label for="note-body">Текст</label><textarea class="textarea-field" id="note-body" name="body" maxlength="12000" rows="9" placeholder="Запишите свою мысль...">${esc(item.body)}</textarea></div></form>
      <div class="form-actions"><div><button class="secondary-button" data-action="toggle-pin" data-id="${esc(item.id)}" type="button">${item.pinned ? "Открепить" : "Закрепить"}</button><button class="danger-button" data-action="delete-note" data-id="${esc(item.id)}" type="button">Удалить</button></div><div class="form-actions-right"><span class="eyebrow" id="autosave-status">Сохранено</span><button class="primary-button" type="button" data-action="close-modal">Готово</button></div></div>`);
    $("#note-title")?.focus();
  }

  function showModal(content) {
    $("#modal-root")?.remove();
    const root = document.createElement("div");
    root.id = "modal-root";
    root.className = "modal-backdrop";
    root.innerHTML = `<section class="modal" role="dialog" aria-modal="true">${content}</section>`;
    root.addEventListener("click", event => { if (event.target === root) closeModal(); });
    document.body.append(root);
  }
  function closeModal() {
    const id = $("#note-form")?.dataset.id;
    if (id) {
      const note = data.notes.find(item => item.id === id);
      if (note && !note.title.trim() && !note.body.trim()) data.notes = data.notes.filter(item => item.id !== id);
      save();
    }
    $("#modal-root")?.remove();
    render();
  }
  const byId = id => data.tasks.find(task => task.id === id);

  function deleteTask(id) {
    const index = data.tasks.findIndex(task => task.id === id);
    if (index < 0) return;
    lastDeleted = { kind: "task", item: data.tasks[index], index };
    data.tasks.splice(index, 1);
    save();
    $("#modal-root")?.remove();
    render();
    toast("Задача удалена", true);
  }
  function deleteNote(id) {
    const index = data.notes.findIndex(note => note.id === id);
    if (index < 0) return;
    lastDeleted = { kind: "note", item: data.notes[index], index };
    data.notes.splice(index, 1);
    save();
    $("#modal-root")?.remove();
    render();
    toast("Заметка удалена", true);
  }
  function undoDelete() {
    if (!lastDeleted) return;
    const list = lastDeleted.kind === "task" ? data.tasks : data.notes;
    list.splice(Math.min(lastDeleted.index, list.length), 0, lastDeleted.item);
    lastDeleted = null;
    save();
    $("#toast").classList.remove("show");
    render();
  }

  function toggleTask(id) {
    const task = byId(id);
    if (!task) return;
    task.done = !task.done;
    task.completedAt = task.done ? today() : "";
    save();
    render();
  }
  function shiftCalendar(delta) {
    const amount = calendarMode === "month" ? 0 : (calendarMode === "week" ? 7 : 1);
    if (calendarMode === "month") calendarDate.setMonth(calendarDate.getMonth() + delta);
    else calendarDate.setDate(calendarDate.getDate() + amount * delta);
    render();
  }

  function exportData() {
    const blob = new Blob([JSON.stringify({ ...data, exportedAt: new Date().toISOString() }, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `moy-den-${today()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    toast("Резервная копия загружена");
  }
  function validateBackup(value) {
    if (!value || typeof value !== "object" || !Array.isArray(value.tasks) || !Array.isArray(value.notes) || !value.settings || typeof value.settings !== "object") throw new Error("Файл не похож на резервную копию «Мой день».");
    if (value.tasks.length > 20000 || value.notes.length > 10000) throw new Error("В файле слишком много записей.");
    const validDate = date => !date || (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && isoDate(new Date(`${date}T12:00:00`)) === date);
    for (const task of value.tasks) {
      if (!task || typeof task.id !== "string" || typeof task.title !== "string" || !task.title.trim() || task.title.length > 160
        || !validDate(task.date) || (task.description != null && (typeof task.description !== "string" || task.description.length > 4000))
        || (task.category != null && (typeof task.category !== "string" || task.category.length > 40))
        || (task.time != null && task.time !== "" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(task.time))
        || !["low", "medium", "high", undefined].includes(task.priority)
        || (task.done != null && typeof task.done !== "boolean")
        || (task.completedAt != null && !validDate(task.completedAt))) throw new Error("В резервной копии найдена некорректная задача.");
    }
    for (const note of value.notes) {
      if (!note || typeof note.id !== "string" || typeof note.title !== "string" || typeof note.body !== "string"
        || note.title.length > 120 || note.body.length > 12000
        || (note.pinned != null && typeof note.pinned !== "boolean")
        || (note.updatedAt != null && typeof note.updatedAt !== "string")) throw new Error("В резервной копии найдена некорректная заметка.");
    }
    if (!["light", "dark", undefined].includes(value.settings.theme)
      || (value.settings.pin != null && typeof value.settings.pin !== "string")
      || (value.settings.pin && !/^[a-f0-9]{64}$/.test(value.settings.pin))) throw new Error("Некорректные настройки в резервной копии.");
    return { version: 1, tasks: value.tasks, notes: value.notes, settings: { theme: value.settings.theme || "light", pin: value.settings.pin || "" } };
  }

  document.addEventListener("click", event => {
    const target = event.target.closest("[data-page], [data-action], [data-filter], [data-calendar-mode], [data-date]");
    if (!target) return;
    if (target.dataset.page) { page = target.dataset.page; render(); return; }
    if (target.dataset.filter) { taskFilter = target.dataset.filter; render(); return; }
    if (target.dataset.calendarMode) { calendarMode = target.dataset.calendarMode; render(); return; }
    if (target.dataset.date) { calendarDate = new Date(`${target.dataset.date}T12:00:00`); render(); return; }
    const id = target.dataset.id;
    switch (target.dataset.action) {
      case "new-task": openTask(null, page === "calendar" ? isoDate(calendarDate) : ""); break;
      case "edit-task": { const task = byId(id); if (task) openTask(task); break; }
      case "toggle-task": toggleTask(id); break;
      case "delete-task": deleteTask(id); break;
      case "new-note": openNote(); break;
      case "edit-note": { const note = data.notes.find(item => item.id === id); if (note) openNote(note); break; }
      case "delete-note": deleteNote(id); break;
      case "toggle-pin": {
        const note = data.notes.find(item => item.id === id);
        if (note) { note.pinned = !note.pinned; note.updatedAt = new Date().toISOString(); save(); openNote(note); }
        break;
      }
      case "close-modal": closeModal(); break;
      case "undo-delete": undoDelete(); break;
      case "calendar-prev": shiftCalendar(-1); break;
      case "calendar-next": shiftCalendar(1); break;
      case "toggle-theme": data.settings.theme = data.settings.theme === "dark" ? "light" : "dark"; save(); render(); break;
      case "export": exportData(); break;
      case "import": $("#import-file").click(); break;
      case "remove-pin":
        if (confirm("Отключить код-пароль?")) { data.settings.pin = ""; save(); render(); }
        break;
      case "lock-now": isLocked = true; render(); break;
      case "reload": location.reload(); break;
    }
  });

  document.addEventListener("input", event => {
    if (event.target.matches("[data-search='tasks']")) {
      taskQuery = event.target.value;
      const position = event.target.selectionStart;
      render();
      const input = $("[data-search='tasks']");
      input?.focus(); input?.setSelectionRange(position, position);
    } else if (event.target.matches("[data-search='notes']")) {
      noteQuery = event.target.value;
      const position = event.target.selectionStart;
      render();
      const input = $("[data-search='notes']");
      input?.focus(); input?.setSelectionRange(position, position);
    } else if (event.target.matches("#note-form input, #note-form textarea")) {
      const form = event.target.closest("#note-form");
      const note = data.notes.find(item => item.id === form.dataset.id);
      if (!note) return;
      note[event.target.name] = event.target.value;
      note.updatedAt = new Date().toISOString();
      $("#autosave-status").textContent = "Сохраняется…";
      clearTimeout(window.noteSaveTimer);
      window.noteSaveTimer = setTimeout(() => { save(); if ($("#autosave-status")) $("#autosave-status").textContent = "Сохранено"; }, 250);
    }
  });

  document.addEventListener("submit", async event => {
    event.preventDefault();
    if (event.target.id === "task-form") {
      const form = event.target;
      const fields = Object.fromEntries(new FormData(form).entries());
      const task = form.dataset.id ? byId(form.dataset.id) : { id: uid(), done: false, completedAt: "" };
      if (!task) return;
      Object.assign(task, {
        title: String(fields.title).trim(), description: String(fields.description || "").trim(),
        date: String(fields.date || ""), time: String(fields.time || ""),
        category: String(fields.category || "").trim(), priority: fields.priority
      });
      if (!form.dataset.id) data.tasks.push(task);
      await save();
      $("#modal-root")?.remove();
      render();
      toast(form.dataset.id ? "Задача сохранена" : "Задача добавлена");
    } else if (event.target.id === "pin-form") {
      const pin = $("#pin-input").value;
      if (!/^\d{4,8}$/.test(pin)) { toast("Код должен содержать от 4 до 8 цифр"); return; }
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pin));
      data.settings.pin = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
      await save();
      toast("Код-пароль сохранён");
      render();
    } else if (event.target.id === "unlock-form") {
      const pin = $("#unlock-pin").value;
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pin));
      const entered = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
      if (entered === data.settings.pin) { isLocked = false; render(); }
      else { $("#pin-error").textContent = "Неверный код. Попробуйте ещё раз."; $("#unlock-pin").value = ""; $("#unlock-pin").focus(); }
    }
  });

  document.addEventListener("change", async event => {
    if (event.target.id !== "import-file" || !event.target.files?.[0]) return;
    const file = event.target.files[0];
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error("Файл больше 10 МБ.");
      const imported = validateBackup(JSON.parse(await file.text()));
      if (!confirm(`Будут заменены текущие данные: ${imported.tasks.length} задач и ${imported.notes.length} заметок. Продолжить?`)) return;
      data = imported;
      await save();
      render();
      toast("Данные восстановлены");
    } catch (error) {
      toast(`Не удалось восстановить: ${error.message}`);
    } finally { event.target.value = ""; }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && $("#modal-root")) closeModal();
  });

  async function init() {
    data = await MyDayStore.load();
    if (!Array.isArray(data.tasks) || !Array.isArray(data.notes)) data = MyDayStore.defaults();
    isLocked = Boolean(data.settings.pin);
    render();
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      navigator.serviceWorker.register("./sw.js").catch(error => console.warn("Service worker не зарегистрирован:", error));
    }
  }
  init().catch(error => {
    console.error("Не удалось запустить приложение:", error);
    $("#app").innerHTML = `<main class="lock-screen"><section class="lock-card"><h1>Не удалось открыть приложение</h1><p>${esc(error.message)}</p><button class="primary-button" data-action="reload">Перезагрузить</button></section></main>`;
  });
})();
