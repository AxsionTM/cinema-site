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
    sessions: ["12:00", "18:30"],
  },
  {
    id: 2,
    title: "Интерстеллар",
    genre: "Фантастика",
    duration: 169,
    sessions: ["15:00", "21:00"],
  },
  {
    id: 3,
    title: "Джон Уик",
    genre: "Боевик",
    duration: 101,
    sessions: ["13:30", "19:00"],
  },
  {
    id: 4,
    title: "Отель Гранд Будапешт",
    genre: "Комедия",
    duration: 99,
    sessions: ["11:00", "17:15"],
  },
];

// Занятые места: { "1-18:30": ["A1", "B4"], ... }
const bookedSeats = {};

// ---------- Вспомогательные функции ----------

// Ищем сеанс по id вида "1-18:30"
function findSession(sessionId) {
  for (const movie of movies) {
    for (const time of movie.sessions) {
      if (`${movie.id}-${time}` === sessionId) {
        return { movie, time };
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

// Бронирование места
app.post("/api/book", (req, res) => {
  const { sessionId, seat } = req.body || {};

  if (!sessionId || !findSession(sessionId)) {
    return res.status(400).json({ error: "Сеанс не найден" });
  }

  if (!isValidSeat(seat)) {
    return res.status(400).json({ error: "Такого места не существует" });
  }

  if (!bookedSeats[sessionId]) {
    bookedSeats[sessionId] = [];
  }

  if (bookedSeats[sessionId].includes(seat)) {
    return res.status(409).json({ error: `Место ${seat} уже занято` });
  }

  bookedSeats[sessionId].push(seat);
  res.json({ booked: bookedSeats[sessionId] });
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
