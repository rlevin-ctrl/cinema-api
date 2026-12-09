import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsEmail,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Length,
  Min,
  ValidateNested,
} from 'class-validator';

export class BookingSeatDto {
  @ApiProperty({ example: 3, minimum: 1 })
  @IsInt()
  @Min(1)
  row!: number;

  @ApiProperty({ example: 7, minimum: 1 })
  @IsInt()
  @Min(1)
  number!: number;
}

export class CustomerDto {
  @ApiProperty({ example: 'Robert Levin', maxLength: 120 })
  @IsString()
  @Length(1, 120)
  name!: string;

  @ApiProperty({ example: 'r.levin@student.neoversity.com.ua' })
  @IsEmail({}, { message: 'Некоректний email' })
  email!: string;
}

export class CreateBookingDto {
  @ApiProperty({ description: 'id сеансу' })
  @IsMongoId({ message: 'sessionId має бути валідним ObjectId' })
  sessionId!: string;

  @ApiProperty({ type: [BookingSeatDto], description: 'Одне або кілька місць' })
  @IsArray()
  @ArrayNotEmpty({ message: 'Потрібно вказати хоча б одне місце' })
  @ValidateNested({ each: true })
  @Type(() => BookingSeatDto)
  seats!: BookingSeatDto[];

  @ApiProperty({ type: CustomerDto })
  @ValidateNested()
  @Type(() => CustomerDto)
  customer!: CustomerDto;

  @ApiPropertyOptional({ enum: ['active', 'cancelled'], default: 'active' })
  @IsOptional()
  @IsString()
  status?: 'active';
}
