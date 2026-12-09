import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { baseSchemaOptions } from '../common/schemas/base-schema';
import { Seat, SeatSchema } from '../halls/hall.schema';
import { Session } from '../sessions/session.schema';

export type BookingDocument = HydratedDocument<Booking>;

@Schema({ _id: false })
export class Customer {
  @Prop({
    required: [true, "Ім'я покупця обов'язкове"],
    trim: true,
    maxlength: 120,
  })
  name!: string;

  @Prop({
    required: [true, "Email покупця обов'язковий"],
    lowercase: true,
    trim: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Некоректний формат email'],
  })
  email!: string;
}

export const CustomerSchema = SchemaFactory.createForClass(Customer);

@Schema(baseSchemaOptions)
export class Booking {
  @Prop({
    type: Types.ObjectId,
    ref: Session.name,
    required: true,
    index: true,
  })
  session!: Types.ObjectId;

  @Prop({ type: SeatSchema, required: true })
  seat!: Seat;

  @Prop({ type: [SeatSchema], default: [] })
  seats!: Seat[];

  @Prop({ type: CustomerSchema, required: true })
  customer!: Customer;

  @Prop({ enum: ['active', 'cancelled'], default: 'active' })
  status!: 'active' | 'cancelled';
}

export const BookingSchema = SchemaFactory.createForClass(Booking);

// одне місце на сеансі — лише одне активне бронювання
BookingSchema.index(
  { session: 1, 'seat.row': 1, 'seat.number': 1 },
  { unique: true, partialFilterExpression: { status: 'active' } },
);
