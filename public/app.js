// ---------- Состояние ----------
let movies = [];
let selectedMovie = null;
let selectedSessionId = null;
let selectedSeat = null;
let hall = null; // { rows, seatsPerRow, booked }

// ---------- Элементы страницы ----------
const moviesEl = document.getElementById("movies");
const sessionsEl = document.getElementById("sessions");
const seatsEl = document.getElementById("seats");
const selectedMovieTitleEl = document.getElementById("selected-movie-title");
const selectedSessionEl = document.getElementById("selected-session");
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
      <h3>${movie.title}</h3>
      <p>${movie.genre} · ${movie.duration} мин</p>
      <button class="session">Выбрать</button>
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
    button.className = "session";
    button.textContent = time;
    button.addEventListener("click", () => selectSession(`${selectedMovie.id}-${time}`, time));
    sessionsEl.appendChild(button);
  });
}

async function selectSession(sessionId, time) {
  selectedSessionId = sessionId;
  selectedSeat = null;

  selectedSessionEl.textContent = `${selectedMovie.title} · ${time}`;
  document.getElementById("step-sessions").hidden = true;
  document.getElementById("step-seats").hidden = false;

  showMessage("");
  await loadSeats();
}

// ---------- Места ----------
async function loadSeats() {
  const response = await fetch(`/api/seats?sessionId=${encodeURIComponent(selectedSessionId)}`);
  hall = await response.json();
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

      if (hall.booked.includes(seatId)) {
        seat.classList.add("booked");
        seat.disabled = true;
      } else if (seatId === selectedSeat) {
        seat.classList.add("selected");
      }

      seat.addEventListener("click", () => selectSeat(seatId));
      rowEl.appendChild(seat);
    }

    seatsEl.appendChild(rowEl);
  });

  updateBookButton();
}

function selectSeat(seatId) {
  selectedSeat = seatId;
  renderSeats();
}

function updateBookButton() {
  bookButton.disabled = !selectedSeat;
  bookButton.textContent = selectedSeat
    ? `Забронировать место ${selectedSeat}`
    : "Забронировать";
}

// ---------- Бронирование ----------
async function bookSeat() {
  const seat = selectedSeat;

  const response = await fetch("/api/book", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: selectedSessionId, seat }),
  });

  const data = await response.json();

  if (!response.ok) {
    showMessage(data.error, true);
    // Обновляем карту мест: вдруг место занял кто-то другой
    await loadSeats();
    return;
  }

  showMessage(`Место ${seat} забронировано!`);
  selectedSeat = null;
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

bookButton.addEventListener("click", bookSeat);

// ---------- Старт ----------
loadMovies();
