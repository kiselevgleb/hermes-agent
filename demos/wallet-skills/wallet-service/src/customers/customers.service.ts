import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { money } from '../common/money';
import { PrismaService } from '../prisma/prisma.service';
import { CustomerListDto, CustomerResponseDto, WalletResponseDto } from './dto/customer.dto';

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

  async list(page: number, limit: number): Promise<CustomerListDto> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException('limit must be between 1 and 100');
    }
    if (!Number.isInteger(page) || page < 1) {
      throw new BadRequestException('page must be a positive integer');
    }

    // Page numbers are easier for the admin UI than opaque cursors.
    const customers = await this.prisma.customer.findMany({
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    });

    const items: CustomerListDto['items'] = [];
    for (const customer of customers) {
      const wallet = await this.prisma.wallet.findUnique({ where: { customerId: customer.id } });
      if (!wallet) continue;
      items.push({
        id: customer.id,
        name: customer.name,
        createdAt: customer.createdAt.toISOString(),
        walletId: wallet.id,
        balance: money(wallet.balance),
      });
    }

    return { items, page, limit };
  }
}
