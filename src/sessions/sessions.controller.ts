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
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateSessionDto, SessionsQueryDto } from './dto/create-session.dto';
import { Session } from './session.schema';
import { SessionsService } from './sessions.service';

@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  @ApiOperation({ summary: 'Створити сеанс' })
  @ApiCreatedResponse({ description: 'Сеанс створено' })
  create(@Body() dto: CreateSessionDto): Promise<Session> {
    return this.sessionsService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Сеанси з пагінацією; film і hall розкриті через populate',
  })
  findAll(@Query() query: SessionsQueryDto) {
    return this.sessionsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Один сеанс із розкритими film і hall' })
  findOne(@Param('id', ParseObjectIdPipe) id: string): Promise<Session> {
    return this.sessionsService.findOne(id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Видалити сеанс' })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.sessionsService.remove(id);
  }
}
