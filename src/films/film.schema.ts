import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { baseSchemaOptions } from '../common/schemas/base-schema';

export type FilmDocument = HydratedDocument<Film>;

@Schema(baseSchemaOptions)
export class Film {
  @Prop({
    required: [true, "Назва фільму обов'язкова"],
    trim: true,
    maxlength: 200,
  })
  title!: string;

  @Prop({
    required: [true, "Рік випуску обов'язковий"],
    min: [1888, 'Рік не може бути ранішим за 1888'],
    max: [2100, 'Рік не може бути пізнішим за 2100'],
  })
  year!: number;

  @Prop({ type: [String], default: [] })
  genres!: string[];

  @Prop({ trim: true, default: '' })
  description!: string;

  @Prop({
    required: true,
    min: [1, 'Тривалість має бути додатною'],
    default: 90,
  })
  durationMinutes!: number;
}

export const FilmSchema = SchemaFactory.createForClass(Film);

// унікальний індекс: два фільми з однаковою назвою і роком неможливі
FilmSchema.index({ title: 1, year: 1 }, { unique: true });
