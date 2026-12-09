import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { Booking } from './booking.schema';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';

@ApiTags('bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @ApiOperation({
    summary: 'Забронювати місця (одне атомарне оновлення сеансу)',
  })
  @ApiCreatedResponse({ description: 'Місця заброньовано' })
  @ApiConflictResponse({ description: 'Місце вже зайняте' })
  create(@Body() dto: CreateBookingDto): Promise<Booking> {
    return this.bookingsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Бронювання за сеансом' })
  findBySession(@Query('sessionId', ParseObjectIdPipe) sessionId: string) {
    return this.bookingsService.findBySession(sessionId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Скасувати бронювання — місця звільняються' })
  cancel(@Param('id', ParseObjectIdPipe) id: string) {
    return this.bookingsService.cancel(id);
  }
}
