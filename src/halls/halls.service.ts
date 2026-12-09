import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  PaginatedResult,
  PaginationQueryDto,
  buildMeta,
} from '../common/dto/pagination-query.dto';
import { CreateHallDto } from './dto/create-hall.dto';
import { Hall, HallDocument } from './hall.schema';

@Injectable()
export class HallsService {
  constructor(
    @InjectModel(Hall.name) private readonly hallModel: Model<HallDocument>,
  ) {}

  async create(dto: CreateHallDto): Promise<Hall> {
    const seats = (
      dto.seats && dto.seats.length > 0
        ? dto.seats
        : this.generateSeats(dto.rows, dto.seatsPerRow)
    ) as Array<{ row: number; number: number; type?: "standard" | "vip" }>;

    // у межах одного залу місце не може повторюватись
    const seen = new Set<string>();
    for (const seat of seats) {
      const key = `${seat.row}:${seat.number}`;
      if (seen.has(key)) {
        throw new BadRequestException(
          `Місце ряд ${seat.row} №${seat.number} вказано двічі`,
        );
      }
      seen.add(key);
    }

    const created = await this.hallModel.create({
      name: dto.name,
      rows: dto.rows,
      seatsPerRow: dto.seatsPerRow,
      seats: seats.map((s) => ({ ...s, type: s.type ?? 'standard' })),
    });
    return created.toJSON() as Hall;
  }

  private generateSeats(
    rows: number,
    seatsPerRow: number,
  ): CreateHallDto['seats'] {
    const seats = [];
    for (let row = 1; row <= rows; row += 1) {
      for (let number = 1; number <= seatsPerRow; number += 1) {
        seats.push({ row, number, type: 'standard' as const });
      }
    }
    return seats;
  }

  async findAll(query: PaginationQueryDto): Promise<PaginatedResult<Hall>> {
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      this.hallModel
        .find()
        .sort({ name: 1 })
        .skip(skip)
        .limit(query.limit)
        .exec(),
      this.hallModel.countDocuments().exec(),
    ]);
    return {
      data: items.map((doc) => doc.toJSON() as Hall),
      meta: buildMeta(total, query.page, query.limit),
    };
  }

  async findOne(id: string): Promise<Hall> {
    const doc = await this.hallModel.findById(id).exec();
    if (!doc) {
      throw new NotFoundException(`Зал ${id} не знайдено`);
    }
    return doc.toJSON() as Hall;
  }

  /**
   * Перевірка, що місце існує в схемі залу.
   * Використовується сервісом бронювань перед атомарним оновленням.
   */
  async assertSeatExists(
    hallId: string,
    row: number,
    number: number,
  ): Promise<void> {
    const exists = await this.hallModel
      .exists({ _id: hallId, 'seats.row': row, 'seats.number': number })
      .exec();
    if (!exists) {
      throw new BadRequestException(
        `Місця ряду ${row} під номером ${number} немає в схемі залу`,
      );
    }
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const doc = await this.hallModel.findByIdAndDelete(id).exec();
    if (!doc) {
      throw new NotFoundException(`Зал ${id} не знайдено`);
    }
    return { deleted: true, id };
  }
}
