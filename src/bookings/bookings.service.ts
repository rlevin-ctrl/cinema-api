import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { HallsService } from '../halls/halls.service';
import { Session, SessionDocument } from '../sessions/session.schema';
import { CreateBookingDto } from './dto/create-booking.dto';
import { Booking, BookingDocument } from './booking.schema';

@Injectable()
export class BookingsService {
  constructor(
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
    @InjectModel(Session.name)
    private readonly sessionModel: Model<SessionDocument>,
    private readonly hallsService: HallsService,
  ) {}

  /**
   * Бронювання — ОДНЕ атомарне оновлення документа сеансу:
   * фільтр з $nor відсікає зайняті місця, $push додає нові.
   * Якщо хоч одне місце вже зайняте — matchedCount = 0 → 409.
   */
  async create(dto: CreateBookingDto): Promise<Booking> {
    // 1. сеанс існує?
    const session = await this.sessionModel.findById(dto.sessionId).exec();
    if (!session) {
      throw new NotFoundException(`Сеанс ${dto.sessionId} не знайдено`);
    }

    // 2. дубль місця в самому запиті → 400
    const seen = new Set<string>();
    for (const seat of dto.seats) {
      const key = `${seat.row}:${seat.number}`;
      if (seen.has(key)) {
        throw new BadRequestException(
          `Місце ряд ${seat.row} №${seat.number} передано двічі в одному запиті`,
        );
      }
      seen.add(key);
    }

    // 3. місця існують у схемі залу → інакше 400
    for (const seat of dto.seats) {
      await this.hallsService.assertSeatExists(
        String(session.hall),
        seat.row,
        seat.number,
      );
    }

    // 4. атомарне оновлення: жодне з місць не повинно бути зайнятим
    const notOccupied = dto.seats.map((s) => ({
      occupiedSeats: { $elemMatch: { row: s.row, number: s.number } },
    }));

    const result = await this.sessionModel.updateOne(
      { _id: session._id, $nor: notOccupied },
      { $push: { occupiedSeats: { $each: dto.seats } } },
    );

    if (result.matchedCount === 0) {
      throw new ConflictException(
        `Одне з місць уже зайняте на сеансі ${dto.sessionId}`,
      );
    }

    // 5. створюємо документ бронювання
    const created = await this.bookingModel.create({
      session: dto.sessionId,
      seat: dto.seats[0],
      seats: dto.seats,
      customer: dto.customer,
      status: 'active',
    });
    return created.toJSON() as Booking;
  }

  /**
   * Скасування: $pull повертає місце в сеанс й видаляє запис бронювання.
   */
  async cancel(id: string): Promise<{ cancelled: true; id: string }> {
    const booking = await this.bookingModel.findById(id).exec();
    if (!booking) {
      throw new NotFoundException(`Бронювання ${id} не знайдено`);
    }

    const seats =
      booking.seats && booking.seats.length > 0 ? booking.seats : [booking.seat];

    await this.sessionModel.updateOne(
      { _id: booking.session },
      {
        $pull: {
          occupiedSeats: {
            $or: seats.map((s) => ({ row: s.row, number: s.number })),
          },
        },
      },
    );

    await this.bookingModel.deleteOne({ _id: booking._id }).exec();
    return { cancelled: true, id };
  }

  async findBySession(sessionId: string): Promise<Booking[]> {
    const docs = await this.bookingModel
      .find({ session: new Types.ObjectId(sessionId) })
      .exec();
    return docs.map((d) => d.toJSON() as Booking);
  }
}
