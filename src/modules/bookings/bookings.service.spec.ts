import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { BookingsService } from './bookings.service';
import { Booking } from './entities/booking.entity';
import { BookingStatus } from './entities/booking-status.enum';
import { Service } from '../services/entities/service.entity';

type MockRepo<T extends object = any> = Partial<
  Record<keyof Repository<T>, jest.Mock>
>;

const createMockRepo = <T extends object = any>(): MockRepo<T> => ({
  create: jest.fn(),
  save: jest.fn(),
  findOne: jest.fn(),
  remove: jest.fn(),
  createQueryBuilder: jest.fn(),
});

describe('BookingsService', () => {
  let service: BookingsService;
  let bookingRepo: MockRepo<Booking>;
  let serviceRepo: MockRepo<Service>;

  const activeService: Service = {
    id: 'service-1',
    title: 'Yoga Class',
    description: 'desc',
    duration: 45,
    price: 15.5,
    isActive: true,
    bookings: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const baseDto = {
    customerName: 'Jane Doe',
    customerEmail: 'jane@example.com',
    customerPhone: '+94771234567',
    serviceId: 'service-1',
    bookingDate: '2999-01-01',
    bookingTime: '10:00',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: getRepositoryToken(Booking), useValue: createMockRepo() },
        { provide: getRepositoryToken(Service), useValue: createMockRepo() },
      ],
    }).compile();

    service = module.get(BookingsService);
    bookingRepo = module.get(getRepositoryToken(Booking));
    serviceRepo = module.get(getRepositoryToken(Service));
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('throws NotFoundException when the service does not exist', async () => {
      serviceRepo.findOne!.mockResolvedValue(null);

      await expect(service.create(baseDto as any)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws BadRequestException when the service is inactive', async () => {
      serviceRepo.findOne!.mockResolvedValue({
        ...activeService,
        isActive: false,
      });

      await expect(service.create(baseDto as any)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws ConflictException on duplicate service/date/time (not cancelled)', async () => {
      serviceRepo.findOne!.mockResolvedValue(activeService);
      bookingRepo.findOne!.mockResolvedValue({
        status: BookingStatus.PENDING,
      });

      await expect(service.create(baseDto as any)).rejects.toThrow(
        ConflictException,
      );
    });

    it('allows re-booking a slot whose previous booking was cancelled', async () => {
      serviceRepo.findOne!.mockResolvedValue(activeService);
      bookingRepo.findOne!.mockResolvedValue({
        status: BookingStatus.CANCELLED,
      });
      bookingRepo.create!.mockImplementation((dto) => dto);
      bookingRepo.save!.mockImplementation((entity) =>
        Promise.resolve({ id: 'new-booking', ...entity }),
      );

      const result = await service.create(baseDto);

      expect(result).toHaveProperty('id', 'new-booking');
      expect(bookingRepo.save).toHaveBeenCalled();
    });

    it('creates a booking successfully with PENDING status', async () => {
      serviceRepo.findOne!.mockResolvedValue(activeService);
      bookingRepo.findOne!.mockResolvedValue(null);
      bookingRepo.create!.mockImplementation((dto) => dto);
      bookingRepo.save!.mockImplementation((entity) =>
        Promise.resolve({ id: 'booking-1', ...entity }),
      );

      const result = await service.create(baseDto);

      expect(result.status).toBe(BookingStatus.PENDING);
      expect(bookingRepo.save).toHaveBeenCalled();
    });
  });

  describe('updateStatus', () => {
    it('throws NotFoundException when the booking does not exist', async () => {
      bookingRepo.findOne!.mockResolvedValue(null);

      await expect(
        service.updateStatus('missing-id', {
          status: BookingStatus.CONFIRMED,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects transitioning a CANCELLED booking to COMPLETED', async () => {
      bookingRepo.findOne!.mockResolvedValue({
        id: 'b1',
        status: BookingStatus.CANCELLED,
      });

      await expect(
        service.updateStatus('b1', { status: BookingStatus.COMPLETED }),
      ).rejects.toThrow(BadRequestException);
    });

    it('allows transitioning a PENDING booking to CONFIRMED', async () => {
      const booking = { id: 'b1', status: BookingStatus.PENDING };
      bookingRepo.findOne!.mockResolvedValue(booking);
      bookingRepo.save!.mockImplementation((entity) => Promise.resolve(entity));

      const result = await service.updateStatus('b1', {
        status: BookingStatus.CONFIRMED,
      });

      expect(result.status).toBe(BookingStatus.CONFIRMED);
    });
  });

  describe('cancel', () => {
    it('sets the booking status to CANCELLED', async () => {
      const booking = { id: 'b1', status: BookingStatus.PENDING };
      bookingRepo.findOne!.mockResolvedValue(booking);
      bookingRepo.save!.mockImplementation((entity) => Promise.resolve(entity));

      const result = await service.cancel('b1');

      expect(result.status).toBe(BookingStatus.CANCELLED);
    });
  });

  describe('findOne', () => {
    it('throws NotFoundException when booking is missing', async () => {
      bookingRepo.findOne!.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
