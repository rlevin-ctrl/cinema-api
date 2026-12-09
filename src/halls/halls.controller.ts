import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateHallDto } from './dto/create-hall.dto';
import { Hall } from './hall.schema';
import { HallsService } from './halls.service';

@ApiTags('halls')
@Controller('halls')
export class HallsController {
  constructor(private readonly hallsService: HallsService) {}

  @Post()
  @ApiOperation({
    summary: 'Створити зал; місця генеруються як вкладені документи',
  })
  @ApiCreatedResponse({ description: 'Зал створено' })
  create(@Body() dto: CreateHallDto): Promise<Hall> {
    return this.hallsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Список залів з пагінацією' })
  findAll(@Query() query: PaginationQueryDto) {
    return this.hallsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Один зал за id' })
  findOne(@Param('id', ParseObjectIdPipe) id: string): Promise<Hall> {
    return this.hallsService.findOne(id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Видалити зал' })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.hallsService.remove(id);
  }
}
