import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateFilmDto } from './dto/create-film.dto';
import { FilmsQueryDto } from './dto/films-query.dto';
import { UpdateFilmDto } from './dto/update-film.dto';
import { Film } from './film.schema';
import { FilmsService } from './films.service';

@ApiTags('films')
@Controller('films')
export class FilmsController {
  constructor(private readonly filmsService: FilmsService) {}

  @Post()
  @ApiOperation({ summary: 'Створити фільм' })
  @ApiCreatedResponse({ description: 'Фільм створено' })
  create(@Body() dto: CreateFilmDto): Promise<Film> {
    return this.filmsService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Список фільмів з пагінацією, фільтрами та сортуванням',
  })
  @ApiOkResponse({ description: 'Повертає data + meta пагінації' })
  findAll(@Query() query: FilmsQueryDto) {
    return this.filmsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Один фільм за id' })
  @ApiNotFoundResponse({ description: 'Фільм не знайдено' })
  findOne(@Param('id', ParseObjectIdPipe) id: string): Promise<Film> {
    return this.filmsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Оновити фільм' })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateFilmDto,
  ): Promise<Film> {
    return this.filmsService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Видалити фільм' })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.filmsService.remove(id);
  }
}
