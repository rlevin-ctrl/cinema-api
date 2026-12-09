import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsMongoId,
  IsNumber,
  IsOptional,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class CreateSessionDto {
  @ApiProperty({ description: 'id фільму' })
  @IsMongoId({ message: 'filmId має бути валідним ObjectId' })
  filmId!: string;

  @ApiProperty({ description: 'id залу' })
  @IsMongoId({ message: 'hallId має бути валідним ObjectId' })
  hallId!: string;

  @ApiProperty({ example: '2026-12-10T18:30:00.000Z' })
  @IsDateString({}, { message: 'startsAt має бути ISO-8601 датою' })
  startsAt!: string;

  @ApiProperty({ example: 170 })
  @IsNumber()
  @Min(0)
  price!: number;
}

export class SessionsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Фільтр за фільмом' })
  @IsOptional()
  @IsMongoId()
  filmId?: string;

  @ApiPropertyOptional({ description: 'Фільтр за залом' })
  @IsOptional()
  @IsMongoId()
  hallId?: string;

  @ApiPropertyOptional({
    description: 'Сеанси, що починаються не раніше дати (ISO)',
  })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({
    description: 'Сеанси, що починаються не пізніше дати (ISO)',
  })
  @IsOptional()
  @IsDateString()
  to?: string;
}
