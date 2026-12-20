const path = require("path");
const express = require("express");

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ---------- Данные ----------
// Всё хранится в памяти сервера, без базы данных.
// После перезапуска сервера брони сбрасываются.

const ROWS = ["A", "B", "C", "D", "E"];
const SEATS_PER_ROW = 8;

const movies = [
  {
    id: 1,
    title: "Начало",
    genre: "Фантастика",
    duration: 148,
    sessions: [
      { time: "12:00", price: 300 },
      { time: "18:30", price: 450 },
    ],
  },
  {
    id: 2,
    title: "Интерстеллар",
    genre: "Фантастика",
    duration: 169,
    sessions: [
      { time: "15:00", price: 400 },
      { time: "21:00", price: 500 },
    ],
  },
  {
    id: 3,
    title: "Джон Уик",
    genre: "Боевик",
    duration: 101,
    sessions: [
      { time: "13:30", price: 350 },
      { time: "19:00", price: 450 },
    ],
  },
  {
    id: 4,
    title: "Отель Гранд Будапешт",
    genre: "Комедия",
    duration: 99,
    sessions: [
      { time: "11:00", price: 250 },
      { time: "17:15", price: 400 },
    ],
  },
];

// Занятые места: { "1-18:30": ["A1", "B4"], ... }
const bookedSeats = {};

// ---------- Вспомогательные функции ----------

// Ищем сеанс по id вида "1-18:30"
function findSession(sessionId) {
  for (const movie of movies) {
    for (const session of movie.sessions) {
      if (`${movie.id}-${session.time}` === sessionId) {
        return { movie, session };
      }
    }
  }
  return null;
}

// Проверяем, что место существует, например "A1" или "C7"
function isValidSeat(seat) {
  if (typeof seat !== "string") {
    return false;
  }
  const row = seat[0];
  const number = Number(seat.slice(1));
  return ROWS.includes(row) && number >= 1 && number <= SEATS_PER_ROW;
}

// ---------- API ----------

// Список фильмов
app.get("/api/movies", (req, res) => {
  res.json(movies);
});

// Места на выбранный сеанс
app.get("/api/seats", (req, res) => {
  const sessionId = req.query.sessionId;

  if (!sessionId || !findSession(sessionId)) {
    return res.status(400).json({ error: "Сеанс не найден" });
  }

  res.json({
    rows: ROWS,
    seatsPerRow: SEATS_PER_ROW,
    booked: bookedSeats[sessionId] || [],
  });
});

// Бронирование мест (можно сразу нескольких)
app.post("/api/book", (req, res) => {
  const body = req.body || {};

  // Принимаем и одно место (seat), и несколько (seats)
  let seats = [];
  if (Array.isArray(body.seats)) {
    seats = body.seats;
  } else if (body.seat) {
    seats = [body.seat];
  }
  seats = [...new Set(seats)]; // убираем повторы

  if (!body.sessionId || !findSession(body.sessionId)) {
    return res.status(400).json({ error: "Сеанс не найден" });
  }

  if (seats.length === 0) {
    return res.status(400).json({ error: "Выберите хотя бы одно место" });
  }

  if (!seats.every(isValidSeat)) {
    return res.status(400).json({ error: "Такого места не существует" });
  }

  if (!bookedSeats[body.sessionId]) {
    bookedSeats[body.sessionId] = [];
  }

  // Если хотя бы одно место занято, не бронируем ничего
  const taken = seats.filter((seat) => bookedSeats[body.sessionId].includes(seat));
  if (taken.length > 0) {
    return res.status(409).json({ error: `Уже занято: ${taken.join(", ")}` });
  }

  bookedSeats[body.sessionId].push(...seats);
  res.json({ booked: bookedSeats[body.sessionId] });
});

// ---------- Запуск ----------

// На Vercel файл подключается как модуль, локально запускаем сервер сами.
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Сервер запущен: http://localhost:${PORT}`);
  });
}

module.exports = app;
