import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsOptional,
  IsPhoneNumber,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsNotPastDate } from '../validators/is-not-past-date.validator';

export class CreateBookingDto {
  @ApiProperty({ example: 'Jane Doe' })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  customerName: string;

  @ApiProperty({ example: 'jane.doe@example.com' })
  @IsEmail()
  customerEmail: string;

  @ApiProperty({ example: '+94771234567' })
  @IsPhoneNumber(undefined, {
    message: 'customerPhone must be a valid phone number, e.g. +94771234567',
  })
  customerPhone: string;

  @ApiProperty({
    example: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
    description: 'ID of an existing, active service',
  })
  @IsUUID()
  serviceId: string;

  @ApiProperty({
    example: '2026-08-01',
    description: 'Date in YYYY-MM-DD format. Cannot be in the past.',
  })
  @IsDateString({ strict: true })
  @IsNotPastDate()
  bookingDate: string;

  @ApiProperty({ example: '14:30', description: 'Time in HH:mm format' })
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message: 'bookingTime must be in HH:mm 24-hour format, e.g. 14:30',
  })
  bookingTime: string;

  @ApiPropertyOptional({ example: 'Please call 10 minutes before arrival.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
