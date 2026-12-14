import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateCustomerDto {
  @ApiProperty({ example: 'alice' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;
}

export class ListCustomersQuery {
  @ApiProperty({ required: false, default: 1, minimum: 1, description: 'Page number, starting at 1' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiProperty({ required: false, default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class WalletResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  customerId!: string;

  @ApiProperty({ description: 'Current balance in cents' })
  balance!: number;

  @ApiProperty()
  version!: number;
}

export class CreatedWalletDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ description: 'Current balance in cents' })
  balance!: number;

  @ApiProperty()
  version!: number;
}

export class CustomerResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty({ type: CreatedWalletDto })
  wallet!: CreatedWalletDto;
}

export class CustomerListItemDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  walletId!: string;

  @ApiProperty()
  balance!: number;
}

export class CustomerListDto {
  @ApiProperty({ type: [CustomerListItemDto] })
  items!: CustomerListItemDto[];

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;
}
