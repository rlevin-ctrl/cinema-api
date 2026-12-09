import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HallsModule } from '../halls/halls.module';
import { Session, SessionSchema } from '../sessions/session.schema';
import { Booking, BookingSchema } from './booking.schema';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Booking.name, schema: BookingSchema },
      { name: Session.name, schema: SessionSchema },
    ]),
    HallsModule,
  ],
  controllers: [BookingsController],
  providers: [BookingsService],
})
export class BookingsModule {}
