import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class SeatDto {
  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt()
  @Min(1)
  row!: number;

  @ApiProperty({ example: 5, minimum: 1 })
  @IsInt()
  @Min(1)
  number!: number;

  @ApiPropertyOptional({ enum: ['standard', 'vip'], default: 'standard' })
  @IsOptional()
  @IsIn(['standard', 'vip'])
  type?: 'standard' | 'vip';
}

export class CreateHallDto {
  @ApiProperty({ example: 'Red Hall', maxLength: 120 })
  @IsString()
  @Length(1, 120)
  name!: string;

  @ApiProperty({ example: 8, minimum: 1, maximum: 30 })
  @IsInt()
  @Min(1)
  @Max(30)
  rows!: number;

  @ApiProperty({ example: 12, minimum: 1, maximum: 60 })
  @IsInt()
  @Min(1)
  @Max(60)
  seatsPerRow!: number;

  /**
   * Якщо передано явний список місць — використовується він.
   * Інакше місця генеруються за rows × seatsPerRow.
   */
  @ApiPropertyOptional({ type: [SeatDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SeatDto)
  seats?: SeatDto[];
}
