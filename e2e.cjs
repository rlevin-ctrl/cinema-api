const BASE = "http://127.0.0.1:3000";

const results = [];
function log(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} | ${name} | ${detail}`);
}

async function call(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, body: json };
}

(async () => {
  // прибираємо залишки
  const stamp = Date.now();

  // 1. фільми
  const film1 = await call("POST", "/films", { title: `Interstellar ${stamp}`, year: 2014, genres: ["sci-fi", "drama"], durationMinutes: 169 });
  log("POST /films → 201", film1.status === 201, `status ${film1.status}`);
  log("документ має рядковий id", typeof film1.body.id === "string" && film1.body.id.length === 24 && film1.body._id === undefined, `id=${film1.body.id}`);

  const film2 = await call("POST", "/films", { title: `Dune ${stamp}`, year: 2021, genres: ["sci-fi"], durationMinutes: 155 });
  const film3 = await call("POST", "/films", { title: `Oppenheimer ${stamp}`, year: 2023, genres: ["drama"], durationMinutes: 180 });
  log("створено 3 фільми", [film1, film2, film3].every((f) => f.status === 201), "");

  // 2. унікальний індекс
  const dup = await call("POST", "/films", { title: `Interstellar ${stamp}`, year: 2014 });
  log("дубль (title+year) → 409", dup.status === 409, `status ${dup.status}`);

  // 3. валідація тіла
  const bad = await call("POST", "/films", { title: "X", year: 1200 });
  log("невалідний рік → 400", bad.status === 400, `status ${bad.status}`);

  // 4. пагінація + фільтр + сортування
  const list = await call("GET", `/films?page=1&limit=2&sort=year&order=asc&title=${stamp}`);
  log("пагінація: limit=2", Array.isArray(list.body.data) && list.body.data.length === 2, `отримано ${list.body.data?.length}`);
  log("meta пагінації", !!list.body.meta && typeof list.body.meta.total === "number", JSON.stringify(list.body.meta));
  const sorted = list.body.data.map((f) => f.year);
  log("сортування year asc", sorted[0] <= sorted[1], `years=${sorted}`);

  const filtered = await call("GET", `/films?genre=drama&title=${stamp}&limit=50`);
  log("фільтр за жанром", filtered.body.data.every((f) => f.genres.includes("drama")), `${filtered.body.data.length} записів`);

  // 5. невалідний id → 400
  const badId = await call("GET", "/films/not-an-object-id");
  log("невалідний id → 400", badId.status === 400, `status ${badId.status}`);

  // 6. зал
  const hall = await call("POST", "/halls", { name: `Red Hall ${stamp}`, rows: 3, seatsPerRow: 4 });
  log("POST /halls → 201", hall.status === 201, `status ${hall.status}`);
  log("місця згенеровані (3×4=12)", hall.body.seats?.length === 12, `seats=${hall.body.seats?.length}`);
  log("місце — вкладена схема без _id", hall.body.seats?.[0] && hall.body.seats[0]._id === undefined, JSON.stringify(hall.body.seats?.[0]));

  // 7. сеанс + populate
  const session = await call("POST", "/sessions", {
    filmId: film1.body.id,
    hallId: hall.body.id,
    startsAt: new Date(Date.now() + 86400000).toISOString(),
    price: 170,
  });
  log("POST /sessions → 201", session.status === 201, `status ${session.status}`);

  const sessionView = await call("GET", `/sessions/${session.body.id}`);
  log("populate: film розкрито", typeof sessionView.body.film === "object" && !!sessionView.body.film.title, JSON.stringify(sessionView.body.film)?.slice(0, 90));
  log("populate: hall розкрито", typeof sessionView.body.hall === "object" && !!sessionView.body.hall.name, JSON.stringify(sessionView.body.hall)?.slice(0, 90));

  // 8. бронювання
  const book1 = await call("POST", "/bookings", {
    sessionId: session.body.id,
    seats: [{ row: 1, number: 2 }],
    customer: { name: "Robert Levin", email: "r.levin@student.neoversity.com.ua" },
  });
  log("POST /bookings → 201", book1.status === 201, `status ${book1.status}`);

  // 9. повторне бронювання того ж місця → 409
  const book2 = await call("POST", "/bookings", {
    sessionId: session.body.id,
    seats: [{ row: 1, number: 2 }],
    customer: { name: "Another", email: "other@example.com" },
  });
  log("зайняте місце → 409", book2.status === 409, `status ${book2.status}`);

  // 10. місце поза схемою залу → 400
  const bookBad = await call("POST", "/bookings", {
    sessionId: session.body.id,
    seats: [{ row: 99, number: 500 }],
    customer: { name: "X", email: "x@example.com" },
  });
  log("місце поза залом → 400", bookBad.status === 400, `status ${bookBad.status}`);

  // 11. дубль місця в одному запиті → 400
  const bookDup = await call("POST", "/bookings", {
    sessionId: session.body.id,
    seats: [{ row: 2, number: 1 }, { row: 2, number: 1 }],
    customer: { name: "X", email: "x@example.com" },
  });
  log("дубль місця в запиті → 400", bookDup.status === 400, `status ${bookDup.status}`);

  // 12. скасування звільняє місце
  const cancel = await call("DELETE", `/bookings/${book1.body.id}`);
  log("DELETE /bookings/:id → 200", cancel.status === 200, `status ${cancel.status}`);

  const afterCancel = await call("GET", `/sessions/${session.body.id}`);
  const occupied = afterCancel.body.occupiedSeats ?? [];
  log("місце звільнено після скасування", occupied.length === 0, `occupied=${JSON.stringify(occupied)}`);

  const rebook = await call("POST", "/bookings", {
    sessionId: session.body.id,
    seats: [{ row: 1, number: 2 }],
    customer: { name: "Re Booker", email: "re@example.com" },
  });
  log("місце можна забронювати знову", rebook.status === 201, `status ${rebook.status}`);

  const pass = results.filter((r) => r.ok).length;
  console.log(`\n=== ${pass}/${results.length} перевірок пройдено ===`);
  require("fs").writeFileSync("C:/Users/robol/work/nest/cinema-api/e2e_results.json", JSON.stringify(results, null, 2));
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });