import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { asBigint, money } from '../common/money';
import { PrismaService } from '../prisma/prisma.service';
import { LIST_CUSTOMERS_AFTER_SQL, LIST_CUSTOMERS_SQL } from '../wallets/sql';
import { CustomerListDto, CustomerResponseDto, WalletResponseDto } from './dto/customer.dto';

type CustomerRow = {
  id: string;
  name: string;
  created_at: Date | string;
  wallet_id: string;
  balance: string;
};

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(name: string): Promise<CustomerResponseDto> {
    const created = await this.prisma.$transaction(async (tx) => {
      const customer = await tx.customer.create({ data: { name } });
      const wallet = await tx.wallet.create({ data: { customerId: customer.id, balance: 0n, version: 0 } });
      return { customer, wallet };
    });

    return {
      id: created.customer.id,
      name: created.customer.name,
      createdAt: created.customer.createdAt.toISOString(),
      wallet: {
        id: created.wallet.id,
        balance: money(created.wallet.balance),
        version: created.wallet.version,
      },
    };
  }

  async wallet(customerId: string): Promise<WalletResponseDto> {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: { wallet: true },
    });
    if (!customer) {
      throw new NotFoundException('customer not found');
    }
    if (!customer.wallet) {
      throw new NotFoundException('wallet not found');
    }
    return {
      id: customer.wallet.id,
      customerId: customer.id,
      balance: money(customer.wallet.balance),
      version: customer.wallet.version,
    };
  }

  async list(cursor: string | undefined, limit: number): Promise<CustomerListDto> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException('limit must be between 1 and 100');
    }

    const take = limit + 1;
    const rows = cursor
      ? await this.pageAfter(cursor, take)
      : await this.prisma.$queryRawUnsafe<CustomerRow[]>(LIST_CUSTOMERS_SQL, take);

    const page = rows.slice(0, limit);
    return {
      items: page.map((row) => ({
        id: row.id,
        name: row.name,
        createdAt: iso(row.created_at),
        walletId: row.wallet_id,
        balance: money(asBigint(row.balance)),
      })),
      limit,
      nextCursor: rows.length > limit ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  private async pageAfter(cursor: string, take: number): Promise<CustomerRow[]> {
    const anchor = await this.prisma.customer.findUnique({ where: { id: cursor }, select: { id: true } });
    if (!anchor) {
      throw new BadRequestException('unknown cursor');
    }
    return this.prisma.$queryRawUnsafe<CustomerRow[]>(LIST_CUSTOMERS_AFTER_SQL, cursor, take);
  }
}

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}
