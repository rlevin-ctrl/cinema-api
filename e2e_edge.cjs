/**
 * Розширений набір перевірок Cinema API: граничні випадки, 404/409,
 * атомарність бронювання під паралельним навантаженням, Swagger.
 */
const BASE = "http://127.0.0.1:3000";

const results = [];
function log(name, ok, detail = "") {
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
  return { status: res.status, body: json, raw: text };
}

(async () => {
  const S = Date.now();

  // ---------- фільми: граничні випадки ----------
  const f1 = await call("POST", "/films", { title: `Edge A ${S}`, year: 2019, genres: ["action"], durationMinutes: 120 });
  const f2 = await call("POST", "/films", { title: `Edge B ${S}`, year: 2020, genres: ["action", "comedy"], durationMinutes: 95 });
  const f3 = await call("POST", "/films", { title: `Edge C ${S}`, year: 2021, genres: ["drama"], durationMinutes: 130 });
  log("створення 3 фільмів", [f1, f2, f3].every((x) => x.status === 201), "");

  const nonExistentId = "507f1f77bcf86cd799439011";
  const notFound = await call("GET", `/films/${nonExistentId}`);
  log("валідний, але відсутній id → 404", notFound.status === 404, `status ${notFound.status}`);

  const badLimit = await call("GET", "/films?limit=500");
  log("limit > 100 → 400", badLimit.status === 400, `status ${badLimit.status}`);

  const badPage = await call("GET", "/films?page=0");
  log("page = 0 → 400", badPage.status === 400, `status ${badPage.status}`);

  const badSort = await call("GET", "/films?sort=hacker");
  log("недозволене поле сортування → 400", badSort.status === 400, `status ${badSort.status}`);

  const unknownField = await call("POST", "/films", { title: "X", year: 2020, hacker: 1 });
  log("зайве поле в тілі → 400 (forbidNonWhitelisted)", unknownField.status === 400, `status ${unknownField.status}`);

  const farPage = await call("GET", `/films?title=Edge&page=999&limit=10`);
  log("сторінка за межами → порожній data + meta", Array.isArray(farPage.body.data) && farPage.body.data.length === 0 && farPage.body.meta.page === 999, `data=${farPage.body.data?.length}`);

  // оновлення / видалення
  const upd = await call("PATCH", `/films/${f3.body.id}`, { title: `Edge C renamed ${S}` });
  log("PATCH /films/:id → 200 і нова назва", upd.status === 200 && upd.body.title === `Edge C renamed ${S}`, `status ${upd.status}`);

  const badUpd = await call("PATCH", `/films/${f3.body.id}`, { year: 1500 });
  log("PATCH з невалідним роком → 400", badUpd.status === 400, `status ${badUpd.status}`);

  const tmp = await call("POST", "/films", { title: `Temp ${S}`, year: 1999 });
  const del = await call("DELETE", `/films/${tmp.body.id}`);
  const delAgain = await call("DELETE", `/films/${tmp.body.id}`);
  log("DELETE → 200, повторний DELETE → 404", del.status === 200 && delAgain.status === 404, `${del.status}/${delAgain.status}`);

  // ---------- зали ----------
  const h = await call("POST", "/halls", { name: `Hall Edge ${S}`, rows: 2, seatsPerRow: 3 });
  log("створення залу 2×3", h.status === 201 && h.body.seats.length === 6, `seats=${h.body.seats?.length}`);

  const hDupName = await call("POST", "/halls", { name: `Hall Edge ${S}`, rows: 1, seatsPerRow: 1 });
  log("дубль назви залу → 409", hDupName.status === 409, `status ${hDupName.status}`);

  const hBadSeats = await call("POST", "/halls", { name: `Hall Bad ${S}`, rows: 0, seatsPerRow: 3 });
  log("rows = 0 → 400", hBadSeats.status === 400, `status ${hBadSeats.status}`);

  const hDupSeat = await call("POST", "/halls", {
    name: `Hall DupSeat ${S}`, rows: 1, seatsPerRow: 2,
    seats: [{ row: 1, number: 1 }, { row: 1, number: 1 }],
  });
  log("однакові місця в залі → 400", hDupSeat.status === 400, `status ${hDupSeat.status}`);

  const h2 = await call("POST", "/halls", { name: `Hall Second ${S}`, rows: 1, seatsPerRow: 2 });
  log("другий зал у тій самій БД → 201", h2.status === 201, `status ${h2.status}`);

  // ---------- сеанси ----------
  const sess = await call("POST", "/sessions", {
    filmId: f1.body.id, hallId: h.body.id,
    startsAt: new Date(Date.now() + 7200000).toISOString(), price: 150,
  });
  log("створення сеансу", sess.status === 201, `status ${sess.status}`);

  const sessBadFilm = await call("POST", "/sessions", {
    filmId: nonExistentId, hallId: h.body.id,
    startsAt: new Date(Date.now() + 9000000).toISOString(), price: 150,
  });
  log("сеанс з неіснуючим фільмом → 400", sessBadFilm.status === 400, `status ${sessBadFilm.status}`);

  const sessDup = await call("POST", "/sessions", {
    filmId: f1.body.id, hallId: h.body.id,
    startsAt: sess.body.startsAt, price: 200,
  });
  log("той самий сеанс двічі → 409", sessDup.status === 409, `status ${sessDup.status}`);

  const sessList = await call("GET", `/sessions?limit=5&filmId=${f1.body.id}`);
  const populated = sessList.body.data?.[0];
  log("GET /sessions: film розкрито в списку", !!populated?.film?.title, JSON.stringify(populated?.film)?.slice(0, 60));
  log("GET /sessions: hall розкрито в списку", !!populated?.hall?.name, JSON.stringify(populated?.hall)?.slice(0, 60));

  // ---------- бронювання ----------
  const multi = await call("POST", "/bookings", {
    sessionId: sess.body.id,
    seats: [{ row: 1, number: 1 }, { row: 1, number: 2 }],
    customer: { name: "Robert Levin", email: "r.levin@student.neoversity.com.ua" },
  });
  log("бронювання 2 місць одним запитом → 201", multi.status === 201, `status ${multi.status}`);

  const sessAfter = await call("GET", `/sessions/${sess.body.id}`);
  log("обидва місця зайняті", (sessAfter.body.occupiedSeats ?? []).length === 2, JSON.stringify(sessAfter.body.occupiedSeats));

  const partial = await call("POST", "/bookings", {
    sessionId: sess.body.id,
    seats: [{ row: 1, number: 3 }, { row: 1, number: 1 }],
    customer: { name: "X", email: "x@example.com" },
  });
  log("частково зайнятий набір → 409", partial.status === 409, `status ${partial.status}`);

  const sessAfter2 = await call("GET", `/sessions/${sess.body.id}`);
  log("409 не залишив «напівбронювання»", (sessAfter2.body.occupiedSeats ?? []).length === 2, `occupied=${(sessAfter2.body.occupiedSeats ?? []).length}`);

  const emptySeats = await call("POST", "/bookings", {
    sessionId: sess.body.id, seats: [], customer: { name: "X", email: "x@example.com" },
  });
  log("порожній список місць → 400", emptySeats.status === 400, `status ${emptySeats.status}`);

  const badEmail = await call("POST", "/bookings", {
    sessionId: sess.body.id, seats: [{ row: 1, number: 3 }], customer: { name: "X", email: "not-an-email" },
  });
  log("невалідний email → 400", badEmail.status === 400, `status ${badEmail.status}`);

  const badSession = await call("POST", "/bookings", {
    sessionId: "abc", seats: [{ row: 1, number: 1 }], customer: { name: "X", email: "x@example.com" },
  });
  log("невалідний sessionId → 400", badSession.status === 400, `status ${badSession.status}`);

  // ---------- ГОНКА: 8 паралельних запитів на одне місце ----------
  const sess2 = await call("POST", "/sessions", {
    filmId: f2.body.id, hallId: h.body.id,
    startsAt: new Date(Date.now() + 10800000).toISOString(), price: 180,
  });
  const race = await Promise.all(
    Array.from({ length: 8 }, (_, i) => call("POST", "/bookings", {
      sessionId: sess2.body.id,
      seats: [{ row: 2, number: 2 }],
      customer: { name: `Racer ${i}`, email: `racer${i}@example.com` },
    })),
  );
  const created = race.filter((r) => r.status === 201).length;
  const conflicts = race.filter((r) => r.status === 409).length;
  log("гонка 8 запитів на 1 місце: рівно один 201", created === 1, `201=${created}, 409=${conflicts}`);
  log("решта отримали 409", conflicts === 7, `409=${conflicts}`);

  const raceSess = await call("GET", `/sessions/${sess2.body.id}`);
  log("у сеансі рівно одне зайняте місце", (raceSess.body.occupiedSeats ?? []).length === 1, `occupied=${(raceSess.body.occupiedSeats ?? []).length}`);

  // ---------- скасування ----------
  const cancelTwice1 = await call("DELETE", `/bookings/${multi.body.id}`);
  const cancelTwice2 = await call("DELETE", `/bookings/${multi.body.id}`);
  log("скасування → 200, повторне → 404", cancelTwice1.status === 200 && cancelTwice2.status === 404, `${cancelTwice1.status}/${cancelTwice2.status}`);

  const afterCancel = await call("GET", `/sessions/${sess.body.id}`);
  log("після скасування місця вільні", (afterCancel.body.occupiedSeats ?? []).length === 0, `occupied=${(afterCancel.body.occupiedSeats ?? []).length}`);

  // ---------- формат відповіді ----------
  log("немає __v у відповіді", f1.body.__v === undefined, "");
  log("id — рядок, _id відсутній", typeof f1.body.id === "string" && f1.body._id === undefined, "");
  log("дати серіалізуються в ISO", typeof f1.body.createdAt === "string", String(f1.body.createdAt).slice(0, 10));

  // ---------- Swagger ----------
  const docs = await fetch(BASE + "/api/docs-json").then((r) => r.json()).catch(() => null);
  const paths = docs ? Object.keys(docs.paths || {}) : [];
  log("Swagger OpenAPI доступний", !!docs && paths.length > 0, `${paths.length} шляхів`);
  log("Swagger описує bookings", paths.some((p) => p.includes("bookings")), "");
  log("Swagger описує sessions", paths.some((p) => p.includes("sessions")), "");
  log("Swagger описує films і halls", paths.some((p) => p.includes("films")) && paths.some((p) => p.includes("halls")), "");

  const pass = results.filter((r) => r.ok).length;
  console.log(`\n=== ${pass}/${results.length} перевірок пройдено ===`);
  const failed = results.filter((r) => !r.ok);
  if (failed.length) {
    console.log("\nПРОВАЛИ:");
    failed.forEach((f) => console.log(" -", f.name, "|", f.detail));
  }
  require("fs").writeFileSync("C:/Users/robol/work/nest/cinema-api/e2e_edge_results.json", JSON.stringify(results, null, 2));
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });