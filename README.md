# Cinema API (NestJS + MongoDB)

REST API кінотеатру: фільми, зали, сеанси та бронювання місць.
Домашнє завдання №3 курсу «Back-end розробка з Node.js (NestJS)» — перехід
з PostgreSQL/TypeORM на MongoDB/Mongoose.

## Технології

- **NestJS** (TypeScript)
- **MongoDB 7** + **Mongoose** — схеми, populate, індекси
- **@nestjs/config + Joi** — валідація змінних оточення до старту
- **class-validator / class-transformer** — валідація DTO
- **Swagger** — документація на `/api/docs`
- **Docker Compose** — MongoDB однією командою

## Запуск

```bash
# 1. база
docker compose up -d

# 2. змінні оточення
cp .env.example .env

# 3. залежності та сервер
npm install
npm run start:dev
```

- API: http://localhost:3000
- Swagger: http://localhost:3000/api/docs

Якщо `MONGO_URI` не задано або має невірний формат, застосунок не стартує й
показує, яка саме змінна не пройшла валідацію (Joi + `validationSchema`), а не
падає пізніше на першому запиті.

## Чому саме MongoDB

У цьому домені головна операція — бронювання місця на конкретний сеанс, і вона
мусить бути **атомарною**: два користувачі одночасно не можуть зайняти одне
місце. У MongoDB це виразно і дешево: зайняті місця зберігаються масивом у
самому документі сеансу, тому бронювання — це **одне** оновлення документа з
умовою в фільтрі (див. нижче). Не потрібні ні транзакція на два запити, ні
блокування рядка.

Додатково: схема залу з місцями — це природно вкладений документ (місце не має
самостійного життя поза залом), а список сеансів читається цілком, без JOIN-ів,
що для каталогу кінотеатру типове навантаження «читань більше, ніж записів».

## Які документи зберігаються і як пов'язані

```
films                      halls                    sessions                 bookings
┌──────────────────┐      ┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│ title  (унікальн.│      │ name   (унікальн.│     │ film  ──ref──►   │     │ session ─ref──►  │
│   разом з year)  │      │ rows             │     │ hall  ──ref──►   │     │ seat {row,number}│
│ year             │      │ seatsPerRow      │     │ startsAt         │     │ seats[]          │
│ genres[]         │      │ seats[ {row,     │     │ price            │     │ customer{name,   │
│ description      │◄─────┤   number, type} ]│     │ occupiedSeats[   │     │   email}         │
│ durationMinutes  │ ref  │   ← вкладена     │     │   {row,number}   │     │ status           │
└──────────────────┘      │     схема Seat   │     │ ]                │     └──────────────────┘
                          └──────────────────┘     └──────────────────┘
```

- **films** — довідник фільмів. Унікальний складений індекс `{title, year}`:
  двох однакових фільмів одного року бути не може.
- **halls** — зал разом зі своїми місцями. `seats` — **вкладена схема** `Seat`
  (`_id: false`), бо місце не є окремою сутністю. Зал знає свою геометрію, і
  саме за нею перевіряється, чи існує місце, яке намагаються забронювати.
- **sessions** — сеанс: посилання `film` і `hall` (ObjectId + `ref`), час
  початку, ціна і **`occupiedSeats`** — масив зайнятих місць.
- **bookings** — факт бронювання: сеанс, місце(я), покупець, статус.

Зв'язки між колекціями — через `ObjectId` + `ref`, і читаються вони через
`populate`: `GET /sessions` повертає не просто id фільму й залу, а їхні назви.

## Ключове рішення: атомарне бронювання

```ts
const notOccupied = seats.map((s) => ({
  occupiedSeats: { $elemMatch: { row: s.row, number: s.number } },
}));

const result = await this.sessionModel.updateOne(
  { _id: sessionId, $nor: notOccupied },   // жодне з місць не зайняте
  { $push: { occupiedSeats: { $each: seats } } },
);

if (result.matchedCount === 0) throw new ConflictException(...); // 409
```

Це **один** запит до бази. Умова «місце вільне» і дія «зайняти місце»
виконуються атомарно на боці MongoDB: якщо між перевіркою і записом хтось
встигне зайняти місце, `matchedCount` буде 0 і клієнт отримає **409 Conflict**.
Саме тому `occupiedSeats` лежить у документі сеансу, а не в окремій колекції.

Скасування бронювання — зворотна операція: `$pull` прибирає місце з
`occupiedSeats` і документ бронювання видаляється, після чого місце знову
доступне.

## Обробка помилок

- невалідний `ObjectId` у шляху → **400** (`ParseObjectIdPipe`), а не 500;
- місце поза схемою залу (ряд 99, місце 500) → **400**;
- те саме місце двічі в одному запиті → **400**;
- місце вже зайняте → **409**;
- порушення унікального індексу (`E11000`) → **409**;
- документи у відповіді мають рядковий `id`, а не `_id` (`toJSON`-трансформ).

## Ендпоінти

| Метод | Шлях | Опис |
|-------|------|------|
| GET | `/` | Статус сервісу та стан підключення до БД |
| POST/GET | `/films` | Створити / список з пагінацією, фільтрами (`title`, `year`, `genre`) і сортуванням |
| GET/PATCH/DELETE | `/films/:id` | Один фільм / оновити / видалити |
| POST/GET | `/halls` | Створити зал (місця генеруються) / список |
| GET/DELETE | `/halls/:id` | Один зал / видалити |
| POST/GET | `/sessions` | Створити сеанс / список з `populate` фільму й залу |
| GET/DELETE | `/sessions/:id` | Один сеанс / видалити |
| POST | `/bookings` | Забронювати місця (атомарно) |
| GET | `/bookings?sessionId=…` | Бронювання сеансу |
| DELETE | `/bookings/:id` | Скасувати — місця звільняються |

## Пагінація

Усі списки приймають `page`, `limit` (1–100), `sort`, `order` (`asc`/`desc`) і
повертають:

```json
{
  "data": [],
  "meta": { "total": 42, "page": 1, "limit": 10, "totalPages": 5,
            "hasNextPage": true, "hasPrevPage": false }
}
```

Фільтрація, сортування та `skip/limit` виконуються запитом до MongoDB — у
пам'ять не тягнеться вся колекція.

## Перевірка

`e2e.cjs` проганяє 23 перевірки проти живого сервера (створення, пагінація,
сортування, фільтри, populate, 409 на зайняте місце, 400 на місце поза залою,
скасування бронювання та повторне бронювання звільненого місця):

```bash
node e2e.cjs
```

## Структура

```
src/
  common/
    dto/pagination-query.dto.ts     пагінація + meta
    filters/all-exceptions.filter.ts Mongoose-помилки → HTTP-коди
    pipes/parse-object-id.pipe.ts    невалідний id → 400
    schemas/base-schema.ts           toJSON: _id → id
  config/env.validation.ts           Joi-схема оточення
  films/                             film.schema.ts, dto/, service, controller
  halls/                             hall.schema.ts (+ вкладена Seat), dto/, service
  sessions/                          session.schema.ts (+ occupiedSeats), service
  bookings/                          booking.schema.ts, service (атомарне оновлення)
```
