import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MSchema } from 'mongoose';
import { baseSchemaOptions } from '../common/schemas/base-schema';

export type HallDocument = HydratedDocument<Hall>;

/**
 * Окрема вкладена схема місця: критерій "вкладені документи описані
 * окремими схемами". _id вимкнено — місце не є самостійною сутністю.
 */
@Schema({ _id: false })
export class Seat {
  @Prop({ required: true, min: 1 })
  row!: number;

  @Prop({ required: true, min: 1 })
  number!: number;

  @Prop({ enum: ['standard', 'vip'], default: 'standard' })
  type!: 'standard' | 'vip';
}

export const SeatSchema = SchemaFactory.createForClass(Seat);

// місце в межах залу унікальне
SeatSchema.index({ row: 1, number: 1 }, { unique: true });

@Schema(baseSchemaOptions)
export class Hall {
  @Prop({
    required: [true, "Назва залу обов'язкова"],
    trim: true,
    unique: true,
    maxlength: 120,
  })
  name!: string;

  @Prop({ required: true, min: [1, 'Має бути хоча б один ряд'], max: 30 })
  rows!: number;

  @Prop({
    required: true,
    min: [1, 'Місць у ряду не може бути нуль'],
    max: 60,
  })
  seatsPerRow!: number;

  @Prop({ type: [SeatSchema], default: [] })
  seats!: Seat[];
}

export const HallSchema = SchemaFactory.createForClass(Hall);
