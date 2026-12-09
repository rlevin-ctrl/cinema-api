import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { baseSchemaOptions } from '../common/schemas/base-schema';
import { Film } from '../films/film.schema';
import { Hall, Seat, SeatSchema } from '../halls/hall.schema';

export type SessionDocument = HydratedDocument<Session>;

@Schema(baseSchemaOptions)
export class Session {
  @Prop({ type: Types.ObjectId, ref: Film.name, required: true, index: true })
  film!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: Hall.name, required: true, index: true })
  hall!: Types.ObjectId;

  @Prop({ required: [true, "Час початку обов'язковий"], index: true })
  startsAt!: Date;

  @Prop({ required: true, min: [0, "Ціна не може бути від'ємною"] })
  price!: number;

  /**
   * Зайняті місця лежать у самому документі сеансу.
   * Саме це дає змогу бронювати одним атомарним оновленням:
   * фільтр перевіряє, що місця немає в масиві, $push додає його.
   */
  @Prop({ type: [SeatSchema], default: [] })
  occupiedSeats!: Seat[];
}

export const SessionSchema = SchemaFactory.createForClass(Session);

// сеанс одного фільму в одному залі не може починатися двічі в ту саму хвилину
SessionSchema.index({ film: 1, hall: 1, startsAt: 1 }, { unique: true });
