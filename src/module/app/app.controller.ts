import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { AppService } from './app.service';

@ApiTags('Health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({
    summary: 'API health check',
    description: 'Returns a simple response when the application is running.',
  })
  @ApiOkResponse({
    description: 'The API is available.',
    schema: {
      type: 'string',
      example: 'Hello World!',
    },
  })
  getHello(): Promise<[unknown[], unknown]> {
    return this.appService.checkDatabase();
  }
}
