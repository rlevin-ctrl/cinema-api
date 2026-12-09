import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PaginatedResult, buildMeta } from '../common/dto/pagination-query.dto';
import { Film } from '../films/film.schema';
import { Hall } from '../halls/hall.schema';
import { CreateSessionDto, SessionsQueryDto } from './dto/create-session.dto';
import { Session, SessionDocument } from './session.schema';

@Injectable()
export class SessionsService {
  constructor(
    @InjectModel(Session.name)
    private readonly sessionModel: Model<SessionDocument>,
    @InjectModel(Film.name) private readonly filmModel: Model<Film>,
    @InjectModel(Hall.name) private readonly hallModel: Model<Hall>,
  ) {}

  async create(dto: CreateSessionDto): Promise<Session> {
    const [film, hall] = await Promise.all([
      this.filmModel.exists({ _id: dto.filmId }).exec(),
      this.hallModel.exists({ _id: dto.hallId }).exec(),
    ]);
    if (!film) {
      throw new BadRequestException(`Фільм ${dto.filmId} не існує`);
    }
    if (!hall) {
      throw new BadRequestException(`Зал ${dto.hallId} не існує`);
    }

    const created = await this.sessionModel.create({
      film: dto.filmId,
      hall: dto.hallId,
      startsAt: new Date(dto.startsAt),
      price: dto.price,
    });
    return created.toJSON() as Session;
  }

  /**
   * populate підтягує назви фільму й залу, а не лише їхні ObjectId.
   */
  async findAll(query: SessionsQueryDto): Promise<PaginatedResult<Session>> {
    const filter: Record<string, any> = {};
    if (query.filmId) filter.film = query.filmId;
    if (query.hallId) filter.hall = query.hallId;
    if (query.from || query.to) {
      filter.startsAt = {};
      if (query.from) filter.startsAt.$gte = new Date(query.from);
      if (query.to) filter.startsAt.$lte = new Date(query.to);
    }

    const skip = (query.page - 1) * query.limit;
    const sortField: string = query.sort ?? 'startsAt';
    const sort: Record<string, 1 | -1> = {
      [sortField]: query.order === 'asc' ? 1 : -1,
    };

    const [items, total] = await Promise.all([
      this.sessionModel
        .find(filter)
        .populate('film', 'title year genres durationMinutes')
        .populate('hall', 'name rows seatsPerRow')
        .sort(sort)
        .skip(skip)
        .limit(query.limit)
        .exec(),
      this.sessionModel.countDocuments(filter).exec(),
    ]);

    return {
      data: items.map((doc) => doc.toJSON() as Session),
      meta: buildMeta(total, query.page, query.limit),
    };
  }

  async findOne(id: string): Promise<Session> {
    const doc = await this.sessionModel
      .findById(id)
      .populate('film', 'title year genres durationMinutes')
      .populate('hall', 'name rows seatsPerRow')
      .exec();
    if (!doc) {
      throw new NotFoundException(`Сеанс ${id} не знайдено`);
    }
    return doc.toJSON() as Session;
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const doc = await this.sessionModel.findByIdAndDelete(id).exec();
    if (!doc) {
      throw new NotFoundException(`Сеанс ${id} не знайдено`);
    }
    return { deleted: true, id };
  }
}
