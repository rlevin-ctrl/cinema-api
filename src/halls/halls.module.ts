import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Hall, HallSchema } from './hall.schema';
import { HallsController } from './halls.controller';
import { HallsService } from './halls.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Hall.name, schema: HallSchema }]),
  ],
  controllers: [HallsController],
  providers: [HallsService],
  exports: [MongooseModule, HallsService],
})
export class HallsModule {}
