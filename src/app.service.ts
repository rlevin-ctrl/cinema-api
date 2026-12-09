import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

@Injectable()
export class AppService {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  getStatus() {
    return {
      status: 'ok',
      database: {
        name: this.connection.name,
        readyState: this.connection.readyState, // 1 = connected
      },
      timestamp: new Date().toISOString(),
    };
  }
}
