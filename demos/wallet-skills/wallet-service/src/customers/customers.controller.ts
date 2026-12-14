import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreateCustomerDto,
  ListCustomersQuery,
  CustomerListDto,
  CustomerResponseDto,
  WalletResponseDto,
} from './dto/customer.dto';
import { CustomersService } from './customers.service';

@ApiTags('customers')
@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Post()
  @HttpCode(201)
  @ApiOperation({ summary: 'Create a customer and an empty wallet.' })
  @ApiCreatedResponse({ type: CustomerResponseDto })
  create(@Body() dto: CreateCustomerDto): Promise<CustomerResponseDto> {
    return this.customers.create(dto.name);
  }

  @Get()
  @ApiOperation({ summary: 'List customers with balances. Pass nextCursor back as cursor.' })
  @ApiOkResponse({ type: CustomerListDto })
  list(@Query() query: ListCustomersQuery): Promise<CustomerListDto> {
    return this.customers.list(query.cursor, query.limit ?? 20);
  }

  @Get(':id/wallet')
  @ApiOperation({ summary: 'Current wallet balance for a customer.' })
  @ApiOkResponse({ type: WalletResponseDto })
  wallet(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<WalletResponseDto> {
    return this.customers.wallet(id);
  }
}
