// ---------- Состояние ----------
let movies = [];
let selectedMovie = null;
let selectedSession = null; // { id, time, price }
let selectedSeats = []; // можно выбрать несколько мест
let hall = null; // { rows, seatsPerRow, booked }

// ---------- Элементы страницы ----------
const moviesEl = document.getElementById("movies");
const sessionsEl = document.getElementById("sessions");
const seatsEl = document.getElementById("seats");
const selectedMovieTitleEl = document.getElementById("selected-movie-title");
const selectedSessionEl = document.getElementById("selected-session");
const selectionSummaryEl = document.getElementById("selection-summary");
const bookButton = document.getElementById("book-button");
const messageEl = document.getElementById("message");
const payButton = document.getElementById("pay-button");
const payMessageEl = document.getElementById("pay-message");

// ---------- Вспомогательное ----------
function formatPrice(value) {
  return `${value.toLocaleString("ru-RU")} ₽`;
}

function getTotal() {
  return selectedSeats.length * selectedSession.price;
}

// ---------- Фильмы ----------
async function loadMovies() {
  const response = await fetch("/api/movies");
  movies = await response.json();
  renderMovies();
}

function renderMovies() {
  moviesEl.innerHTML = "";

  movies.forEach((movie) => {
    const card = document.createElement("div");
    card.className = "movie";
    card.innerHTML = `
      <div class="movie-poster poster-${movie.id}">${movie.title[0]}</div>
      <div class="movie-info">
        <h3>${movie.title}</h3>
        <p>${movie.genre} · ${movie.duration} мин</p>
        <button class="btn">Выбрать</button>
      </div>
    `;

    card.querySelector("button").addEventListener("click", () => selectMovie(movie));
    moviesEl.appendChild(card);
  });
}

function selectMovie(movie) {
  selectedMovie = movie;
  selectedMovieTitleEl.textContent = movie.title;

  document.getElementById("step-movies").hidden = true;
  document.getElementById("step-sessions").hidden = false;
  document.getElementById("step-seats").hidden = true;
  document.getElementById("step-payment").hidden = true;

  renderSessions();
}

// ---------- Сеансы ----------
function renderSessions() {
  sessionsEl.innerHTML = "";

  selectedMovie.sessions.forEach((session) => {
    const button = document.createElement("button");
    button.className = "btn";
    button.innerHTML = `${session.time} <span class="session-price">${formatPrice(session.price)}</span>`;
    button.addEventListener("click", () => selectSession(session));
    sessionsEl.appendChild(button);
  });
}

async function selectSession(session) {
  selectedSession = {
    id: `${selectedMovie.id}-${session.time}`,
    time: session.time,
    price: session.price,
  };
  selectedSeats = [];

  selectedSessionEl.textContent = `${selectedMovie.title} · ${session.time} · ${formatPrice(session.price)} за место`;
  document.getElementById("step-sessions").hidden = true;
  document.getElementById("step-seats").hidden = false;

  messageEl.textContent = "";
  await loadSeats();

  document.getElementById("step-seats").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- Места ----------
async function loadSeats() {
  const response = await fetch(`/api/seats?sessionId=${encodeURIComponent(selectedSession.id)}`);
  hall = await response.json();

  // Убираем из выбора места, которые кто-то успел занять
  selectedSeats = selectedSeats.filter((seat) => !hall.booked.includes(seat));

  renderSeats();
}

function renderSeats() {
  seatsEl.innerHTML = "";

  hall.rows.forEach((row) => {
    const rowEl = document.createElement("div");
    rowEl.className = "seat-row";

    const label = document.createElement("span");
    label.className = "row-label";
    label.textContent = row;
    rowEl.appendChild(label);

    for (let number = 1; number <= hall.seatsPerRow; number++) {
      const seatId = `${row}${number}`;
      const seat = document.createElement("button");
      seat.className = "seat";
      seat.textContent = number;

      if (number === 4) {
        seat.classList.add("aisle"); // проход посередине зала
      }

      if (hall.booked.includes(seatId)) {
        seat.classList.add("booked");
        seat.disabled = true;
      } else if (selectedSeats.includes(seatId)) {
        seat.classList.add("selected");
      }

      seat.addEventListener("click", () => toggleSeat(seatId));
      rowEl.appendChild(seat);
    }

    seatsEl.appendChild(rowEl);
  });

  updateSummary();
}

// Нажали на место: выбрали его или сняли выбор
function toggleSeat(seatId) {
  if (selectedSeats.includes(seatId)) {
    selectedSeats = selectedSeats.filter((seat) => seat !== seatId);
  } else {
    selectedSeats.push(seatId);
  }
  renderSeats();
}

function updateSummary() {
  if (selectedSeats.length === 0) {
    selectionSummaryEl.textContent = "Места не выбраны";
    bookButton.disabled = true;
    bookButton.textContent = "Выберите места";
    return;
  }

  selectionSummaryEl.textContent = `Выбрано: ${selectedSeats.join(", ")} · ${formatPrice(getTotal())}`;
  bookButton.disabled = false;
  bookButton.textContent = `К оплате · ${formatPrice(getTotal())}`;
}

// ---------- Оплата ----------
function openPayment() {
  document.getElementById("order-movie").textContent = selectedMovie.title;
  document.getElementById("order-session").textContent = selectedSession.time;
  document.getElementById("order-seats").textContent = selectedSeats.join(", ");
  document.getElementById("order-count").textContent =
    `${selectedSeats.length} × ${formatPrice(selectedSession.price)}`;
  document.getElementById("order-total").textContent = formatPrice(getTotal());

  document.getElementById("step-seats").hidden = true;
  document.getElementById("step-payment").hidden = false;
  document.getElementById("order").hidden = false;
  document.getElementById("payment-form").hidden = false;
  document.getElementById("payment-success").hidden = true;
  document.getElementById("back-to-seats").hidden = false;
  document.querySelector(".note").hidden = false;

  payMessageEl.textContent = "";
  payButton.disabled = false;
  payButton.textContent = "Оплатить";

  document.getElementById("step-payment").scrollIntoView({ behavior: "smooth", block: "start" });
}

// Проверяем заполнение карты
function validateCard() {
  const number = document.getElementById("card-number").value.replace(/\s/g, "");
  const expiry = document.getElementById("card-expiry").value;
  const cvv = document.getElementById("card-cvv").value;
  const name = document.getElementById("card-name").value.trim();

  if (!/^\d{16}$/.test(number)) {
    return "Введите 16 цифр номера карты";
  }
  if (!/^\d{2}\/\d{2}$/.test(expiry)) {
    return "Срок действия в формате ММ/ГГ";
  }
  if (!/^\d{3}$/.test(cvv)) {
    return "CVV состоит из 3 цифр";
  }
  if (name.length < 2) {
    return "Введите имя на карте";
  }
  return null;
}

async function pay(event) {
  event.preventDefault();

  const error = validateCard();
  if (error) {
    showPayMessage(error, true);
    return;
  }

  const seats = [...selectedSeats];
  payButton.disabled = true;
  payButton.textContent = "Оплата...";

  const response = await fetch("/api/book", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: selectedSession.id, seats }),
  });

  const data = await response.json();

  if (!response.ok) {
    showPayMessage(data.error, true);
    payButton.disabled = false;
    payButton.textContent = "Оплатить";
    return;
  }

  hall.booked = data.booked;
  showSuccess(seats);
}

function showSuccess(seats) {
  const total = seats.length * selectedSession.price;
  const code = `KT-${Math.floor(100000 + Math.random() * 900000)}`;

  document.getElementById("order").hidden = true;
  document.getElementById("payment-form").hidden = true;
  document.getElementById("payment-success").hidden = false;
  document.getElementById("back-to-seats").hidden = true;
  document.querySelector(".note").hidden = true;
  document.getElementById("booking-code").textContent = code;
  document.getElementById("success-details").textContent =
    `${selectedMovie.title} · ${selectedSession.time}\n` +
    `Места: ${seats.join(", ")}\n` +
    `Сумма: ${formatPrice(total)}`;

  selectedSeats = [];
}

function showPayMessage(text, isError = false) {
  payMessageEl.textContent = text;
  payMessageEl.className = isError ? "message error" : "message";
}

// «Новый заказ»: возвращаемся к выбору фильма
function startOver() {
  selectedMovie = null;
  selectedSession = null;
  selectedSeats = [];
  hall = null;

  document.getElementById("payment-form").reset();
  document.getElementById("step-payment").hidden = true;
  document.getElementById("step-sessions").hidden = true;
  document.getElementById("step-seats").hidden = true;
  document.getElementById("step-movies").hidden = false;

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ---------- Кнопки ----------
document.getElementById("back-to-movies").addEventListener("click", () => {
  document.getElementById("step-sessions").hidden = true;
  document.getElementById("step-movies").hidden = false;
});

document.getElementById("back-to-sessions").addEventListener("click", () => {
  document.getElementById("step-seats").hidden = true;
  document.getElementById("step-sessions").hidden = false;
});

document.getElementById("back-to-seats").addEventListener("click", () => {
  document.getElementById("step-payment").hidden = true;
  document.getElementById("step-seats").hidden = false;
});

document.getElementById("new-order").addEventListener("click", startOver);
bookButton.addEventListener("click", openPayment);
document.getElementById("payment-form").addEventListener("submit", pay);

// Красиво форматируем поля карты
document.getElementById("card-number").addEventListener("input", (event) => {
  const digits = event.target.value.replace(/\D/g, "").slice(0, 16);
  event.target.value = (digits.match(/.{1,4}/g) || []).join(" ");
});

document.getElementById("card-expiry").addEventListener("input", (event) => {
  const digits = event.target.value.replace(/\D/g, "").slice(0, 4);
  event.target.value =
    digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
});

document.getElementById("card-cvv").addEventListener("input", (event) => {
  event.target.value = event.target.value.replace(/\D/g, "").slice(0, 3);
});

// ---------- Старт ----------
loadMovies();
