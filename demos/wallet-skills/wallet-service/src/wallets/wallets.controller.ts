import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PurchaseDto, DepositDto, MoneyResponseDto, RollbackDto, CashbackDto } from './dto/money.dto';
import { WalletsService } from './wallets.service';

const walletId = new ParseUUIDPipe({ version: '4' });

@ApiTags('wallets')
@Controller('wallets')
export class WalletsController {
  constructor(private readonly wallets: WalletsService) {}

  @Post(':id/deposit')
  @HttpCode(200)
  @ApiOperation({ summary: 'Credit a wallet. The same externalId returns the original result.' })
  @ApiOkResponse({ type: MoneyResponseDto })
  deposit(@Param('id', walletId) id: string, @Body() dto: DepositDto): Promise<MoneyResponseDto> {
    return this.wallets.deposit(id, dto.externalId, dto.amount);
  }

  @Post(':id/purchase')
  @HttpCode(200)
  @ApiOperation({ summary: 'Debit a wallet for a purchase.' })
  @ApiOkResponse({ type: MoneyResponseDto })
  purchase(@Param('id', walletId) id: string, @Body() dto: PurchaseDto): Promise<MoneyResponseDto> {
    return this.wallets.purchase(id, dto.externalId, dto.amount);
  }

  @Post(':id/cashback')
  @HttpCode(200)
  @ApiOperation({ summary: 'Credit a cashback that references a purchase.' })
  @ApiOkResponse({ type: MoneyResponseDto })
  cashback(@Param('id', walletId) id: string, @Body() dto: CashbackDto): Promise<MoneyResponseDto> {
    return this.wallets.cashback(id, dto.externalId, dto.amount, dto.purchaseExternalId);
  }

  @Post(':id/rollback')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reverse a deposit, purchase, or cashback. A second rollback of the same original is rejected.' })
  @ApiOkResponse({ type: MoneyResponseDto })
  rollback(@Param('id', walletId) id: string, @Body() dto: RollbackDto): Promise<MoneyResponseDto> {
    return this.wallets.rollback(id, dto.externalId, dto.originalExternalId);
  }
}
