import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PaginatedResult, buildMeta } from '../common/dto/pagination-query.dto';
import { CreateFilmDto } from './dto/create-film.dto';
import { FilmsQueryDto } from './dto/films-query.dto';
import { UpdateFilmDto } from './dto/update-film.dto';
import { Film, FilmDocument } from './film.schema';

@Injectable()
export class FilmsService {
  constructor(
    @InjectModel(Film.name) private readonly filmModel: Model<FilmDocument>,
  ) {}

  async create(dto: CreateFilmDto): Promise<Film> {
    const created = await this.filmModel.create(dto);
    return created.toJSON() as Film;
  }

  /** Пагінація, фільтри та сортування виконуються запитом до БД, не в пам'яті. */
  async findAll(query: FilmsQueryDto): Promise<PaginatedResult<Film>> {
    const filter: Record<string, any> = {};

    if (query.title) {
      filter.title = { $regex: query.title.trim(), $options: 'i' };
    }
    if (query.year) {
      filter.year = query.year;
    }
    if (query.genre) {
      filter.genres = query.genre;
    }

    const skip = (query.page - 1) * query.limit;
    const sort: Record<string, 1 | -1> = {
      [query.sort]: query.order === 'asc' ? 1 : -1,
    };

    const [items, total] = await Promise.all([
      this.filmModel
        .find(filter)
        .sort(sort)
        .skip(skip)
        .limit(query.limit)
        .exec(),
      this.filmModel.countDocuments(filter).exec(),
    ]);

    return {
      data: items.map((doc) => doc.toJSON() as Film),
      meta: buildMeta(total, query.page, query.limit),
    };
  }

  async findOne(id: string): Promise<Film> {
    const doc = await this.filmModel.findById(id).exec();
    if (!doc) {
      throw new NotFoundException(`Фільм ${id} не знайдено`);
    }
    return doc.toJSON() as Film;
  }

  async update(id: string, dto: UpdateFilmDto): Promise<Film> {
    const doc = await this.filmModel
      .findByIdAndUpdate(id, dto, { new: true, runValidators: true })
      .exec();
    if (!doc) {
      throw new NotFoundException(`Фільм ${id} не знайдено`);
    }
    return doc.toJSON() as Film;
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const doc = await this.filmModel.findByIdAndDelete(id).exec();
    if (!doc) {
      throw new NotFoundException(`Фільм ${id} не знайдено`);
    }
    return { deleted: true, id };
  }
}
