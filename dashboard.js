const number = new Intl.NumberFormat("en-IN");
const money = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
});
const monthLabel = new Intl.DateTimeFormat("en", {
  month: "short", year: "numeric", timeZone: "UTC",
});
const year = document.querySelector("#year");
const status = document.querySelector("#status");
const measure = document.querySelector("#measure");
const message = document.querySelector("#message");
const metrics = document.querySelector("#metrics");
const breakdown = document.querySelector("#breakdown");
const trend = document.querySelector("#trend");
const barDetail = document.querySelector("#bar-detail");
const table = document.querySelector("#rows");
const keys = ["orders", "value", "minutes", "timed", "late"];

function elements(tag, text, className) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function add(total, row) {
  for (const key of keys) total[key] = (total[key] || 0) + row[key];
  return total;
}

function group(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row[key])) groups.set(row[key], {});
    add(groups.get(row[key]), row);
  }
  return [...groups];
}

function addOptions(input, values) {
  for (const value of new Set(values)) input.add(new Option(value, value));
}

function avg(row) {
  return row.timed ? (row.minutes / row.timed).toFixed(1) + " min" : "—";
}
function lateRate(row) {
  return row.timed ? (100 * row.late / row.timed).toFixed(1) + "%" : "—";
}
function formatMonth(month) {
  return monthLabel.format(new Date(month + "-01T00:00:00Z"));
}

function render(data) {
  const rows = data.filter(row =>
    (!year.value || row.month.startsWith(year.value)) &&
    (!status.value || row.status === status.value));
  const total = rows.reduce(add, {});
  const count = total.orders || 0;
  message.textContent = number.format(count) + (count === 1 ? " order in this view" : " orders in this view");

  const stats = [
    ["Orders", number.format(count)],
    ["Order value", money.format(total.value || 0)],
    ["Avg. delivery time", avg(total)],
    ["Late deliveries", lateRate(total)],
  ];
  metrics.replaceChildren(...stats.map(([label, value]) => {
    const card = elements("article", "", "card metric");
    card.append(elements("span", label), elements("strong", value));
    return card;
  }));

  const months = group(rows, "month");
  const metric = measure.value;
  const format = metric === "value" ? money : number;
  const max = Math.max(1, ...months.map(([, row]) => row[metric]));
  barDetail.textContent = months.length
    ? "Hover over or focus a bar for its exact value."
    : "No monthly activity for these filters.";
  trend.replaceChildren(...months.map(([month, row], index) => {
    const item = elements("div", "", "bar-item");
    const bar = elements("div", "", "bar");
    const description = formatMonth(month) + " · " + format.format(row[metric]);
    bar.tabIndex = 0;
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", description);
    bar.style.height = Math.max(2, 150 * row[metric] / max) + "px";
    bar.addEventListener("mouseenter", () => { barDetail.textContent = description; });
    bar.addEventListener("focus", () => { barDetail.textContent = description; });
    const showTick = months.length <= 12 || index % 6 === 0;
    const tick = showTick ? (months.length <= 12 ? formatMonth(month).slice(0, 3) : month) : "";
    item.append(bar, elements("span", tick, "tick"));
    return item;
  }));

  breakdown.replaceChildren(...group(rows, "status").sort((a, b) => b[1].orders - a[1].orders)
    .map(([label, row]) => {
      const item = elements("div", "", "status-item");
      const caption = elements("div", "", "status-label");
      caption.append(elements("span", label), elements("strong", number.format(row.orders)));
      const progress = elements("progress");
      progress.max = count;
      progress.value = row.orders;
      progress.setAttribute("aria-label", label + " share");
      item.append(caption, progress);
      return item;
    }));

  table.replaceChildren(...months.slice().reverse().map(([month, row]) => {
    const tr = elements("tr");
    for (const value of [formatMonth(month), number.format(row.orders), money.format(row.value), avg(row), lateRate(row)]) {
      tr.append(elements("td", value));
    }
    return tr;
  }));
}

fetch("summary.json")
  .then(response => {
    if (!response.ok) throw new Error("Summary could not be loaded");
    return response.json();
  })
  .then(data => {
    addOptions(year, data.map(row => row.month.slice(0, 4)));
    addOptions(status, data.map(row => row.status).sort());
    for (const input of [year, status, measure]) {
      input.addEventListener("change", () => render(data));
    }
    render(data);
    document.querySelector("#content").hidden = false;
  })
  .catch(() => { message.textContent = "The dashboard data could not be loaded. Please reload the page."; });
