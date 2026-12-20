// ---------- Состояние ----------
let movies = [];
let selectedMovie = null;
let selectedSessionId = null;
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

  renderSessions();
}

// ---------- Сеансы ----------
function renderSessions() {
  sessionsEl.innerHTML = "";

  selectedMovie.sessions.forEach((time) => {
    const button = document.createElement("button");
    button.className = "btn";
    button.textContent = time;
    button.addEventListener("click", () => selectSession(`${selectedMovie.id}-${time}`, time));
    sessionsEl.appendChild(button);
  });
}

async function selectSession(sessionId, time) {
  selectedSessionId = sessionId;
  selectedSeats = [];

  selectedSessionEl.textContent = `${selectedMovie.title} · ${time}`;
  document.getElementById("step-sessions").hidden = true;
  document.getElementById("step-seats").hidden = false;

  showMessage("");
  await loadSeats();

  document.getElementById("step-seats").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- Места ----------
async function loadSeats() {
  const response = await fetch(`/api/seats?sessionId=${encodeURIComponent(selectedSessionId)}`);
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
  } else {
    selectionSummaryEl.textContent = `Выбрано: ${selectedSeats.join(", ")}`;
  }

  bookButton.disabled = selectedSeats.length === 0;
  bookButton.textContent =
    selectedSeats.length > 0
      ? `Забронировать (${selectedSeats.length})`
      : "Забронировать";
}

// ---------- Бронирование ----------
async function bookSeats() {
  const seats = [...selectedSeats];

  const response = await fetch("/api/book", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: selectedSessionId, seats }),
  });

  const data = await response.json();

  if (!response.ok) {
    showMessage(data.error, true);
    // Обновляем карту мест: вдруг места занял кто-то другой
    await loadSeats();
    return;
  }

  showMessage(`Забронировано: ${seats.join(", ")}`);
  selectedSeats = [];
  hall.booked = data.booked;
  renderSeats();
}

function showMessage(text, isError = false) {
  messageEl.textContent = text;
  messageEl.className = isError ? "message error" : "message";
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

bookButton.addEventListener("click", bookSeats);

// ---------- Старт ----------
loadMovies();
