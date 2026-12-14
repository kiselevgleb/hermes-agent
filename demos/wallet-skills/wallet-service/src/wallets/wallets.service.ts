import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { money } from '../common/money';
import { LedgerError, TxType, applyOperation } from './ledger';
import { LedgerGateway } from './ledger.gateway';

export const HOURLY_SPEND_LIMIT = Symbol('HOURLY_SPEND_LIMIT');

export interface MoneyResult {
  id: string;
  walletId: string;
  externalId: string;
  type: TxType;
  amount: number;
  balanceAfter: number;
  idempotentReplay: boolean;
}

@Injectable()
export class WalletsService {
  constructor(
    private readonly ledger: LedgerGateway,
    @Inject(HOURLY_SPEND_LIMIT) private readonly hourlySpendLimit: bigint,
  ) {}

  deposit(walletId: string, externalId: string, amount: number): Promise<MoneyResult> {
    return this.apply(walletId, { type: 'deposit', externalId, amount: this.cents(amount) });
  }

  purchase(walletId: string, externalId: string, amount: number): Promise<MoneyResult> {
    return this.apply(walletId, { type: 'purchase', externalId, amount: this.cents(amount) });
  }

  cashback(walletId: string, externalId: string, amount: number, purchaseExternalId: string): Promise<MoneyResult> {
    return this.apply(walletId, { type: 'cashback', externalId, amount: this.cents(amount), purchaseExternalId });
  }

  rollback(walletId: string, externalId: string, originalExternalId: string): Promise<MoneyResult> {
    return this.apply(walletId, { type: 'rollback', externalId, amount: 0n, originalExternalId });
  }

  private async apply(
    walletId: string,
    input: {
      type: TxType;
      externalId: string;
      amount: bigint;
      purchaseExternalId?: string;
      originalExternalId?: string;
    },
  ): Promise<MoneyResult> {
    try {
      return await this.ledger.run(walletId, async (lock) => {
        if (!lock.wallet) {
          throw new NotFoundException('wallet not found');
        }

        // Cashbacks arrive once per order from the merchant; skip the extra lookup.
        const existing = input.type === 'cashback' ? null : await lock.findTx(input.externalId);
        const purchase = !existing && input.type === 'cashback' ? await lock.findTx(input.purchaseExternalId ?? '') : null;
        const original =
          !existing && input.type === 'rollback' ? await lock.findTx(input.originalExternalId ?? '') : null;
        const alreadyRolledBack =
          !existing && input.type === 'rollback' && input.originalExternalId
            ? (await lock.findRollback(input.originalExternalId)) !== null
            : false;
        const recentSpend = !existing && input.type === 'purchase' ? await lock.recentSpendSum() : 0n;

        const result = applyOperation({
          balance: lock.wallet.balance,
          existing,
          type: input.type,
          externalId: input.externalId,
          amount: input.amount,
          newId: randomUUID(),
          purchase,
          original,
          alreadyRolledBack,
          recentSpend,
          hourlySpendLimit: this.hourlySpendLimit,
        });

        if (!result.idempotent) {
          await lock.commitNew(result.tx, result.balance);
        }

        return {
          id: result.tx.id,
          walletId,
          externalId: result.tx.externalId,
          type: result.tx.type,
          amount: money(result.tx.amount),
          balanceAfter: money(result.balance),
          idempotentReplay: result.idempotent,
        };
      });
    } catch (error) {
      if (error instanceof LedgerError) {
        throw this.toHttp(error);
      }
      throw error;
    }
  }

  private cents(value: number): bigint {
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new BadRequestException('amount must be a positive integer');
    }
    return BigInt(value);
  }

  private toHttp(error: LedgerError): Error {
    switch (error.code) {
      case 'INSUFFICIENT_FUNDS':
      case 'HOURLY_LIMIT':
      case 'ALREADY_ROLLED_BACK':
        return new ConflictException(error.message);
      case 'PURCHASE_NOT_FOUND':
      case 'ORIGINAL_NOT_FOUND':
      case 'INVALID_ROLLBACK':
        return new UnprocessableEntityException(error.message);
      case 'INVALID_AMOUNT':
        return new BadRequestException(error.message);
      default: {
        const neverCode: never = error.code;
        return new BadRequestException(String(neverCode));
      }
    }
  }
}
