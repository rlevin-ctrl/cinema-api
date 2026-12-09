import { BadRequestException, PipeTransform } from '@nestjs/common';
import { Types } from 'mongoose';

/**
 * Кидає 400, якщо рядок не є валідним ObjectId.
 * Без нього Mongoose кидає CastError, який перетворюється на 500.
 */
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!Types.ObjectId.isValid(value) || value.length !== 24) {
      throw new BadRequestException(`Некоректний формат id: "${value}"`);
    }
    return value;
  }
}
