import { Module } from '@nestjs/common';
import { HOURLY_SPEND_LIMIT, WalletsService } from './wallets.service';
import { WalletsController } from './wallets.controller';

@Module({
  controllers: [WalletsController],
  providers: [
    WalletsService,
    {
      provide: HOURLY_SPEND_LIMIT,
      useFactory: () => BigInt(process.env.HOURLY_SPEND_LIMIT ?? '10000000000'),
    },
  ],
})
export class WalletsModule {}
