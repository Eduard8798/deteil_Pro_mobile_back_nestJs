import { Injectable } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';

@Injectable()
export class AppService {
  constructor(private readonly sequelize: Sequelize) {}

  getHello(): string {
    return 'Hello World!';
  }

  async checkDatabase() {
    return this.sequelize.query(
      'SELECT current_database() AS database, current_user AS db_user',
    );
  }
}
