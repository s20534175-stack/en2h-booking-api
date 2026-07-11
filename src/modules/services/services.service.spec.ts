import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { ServicesService } from './services.service';
import { Service } from './entities/service.entity';

const createMockRepo = () => ({
  create: jest.fn(),
  save: jest.fn(),
  findOne: jest.fn(),
  remove: jest.fn(),
  createQueryBuilder: jest.fn(),
});

describe('ServicesService', () => {
  let service: ServicesService;
  let repo: ReturnType<typeof createMockRepo>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServicesService,
        { provide: getRepositoryToken(Service), useValue: createMockRepo() },
      ],
    }).compile();

    service = module.get(ServicesService);
    repo = module.get(getRepositoryToken(Service));
  });

  afterEach(() => jest.clearAllMocks());

  it('creates a service', async () => {
    const dto = {
      title: 'Yoga',
      description: 'A relaxing session',
      duration: 45,
      price: 15.5,
    };
    repo.create.mockImplementation((d) => d);
    repo.save.mockImplementation((entity) =>
      Promise.resolve({ id: 's1', ...entity }),
    );

    const result = await service.create(dto);

    expect(result).toHaveProperty('id', 's1');
    expect(repo.save).toHaveBeenCalled();
  });

  it('throws NotFoundException when service does not exist', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });

  it('returns the service when found', async () => {
    const existing = { id: 's1', title: 'Yoga' };
    repo.findOne.mockResolvedValue(existing);

    const result = await service.findOne('s1');

    expect(result).toEqual(existing);
  });

  it('updates and saves a service', async () => {
    const existing = { id: 's1', title: 'Yoga', isActive: true };
    repo.findOne.mockResolvedValue(existing);
    repo.save.mockImplementation((entity) => Promise.resolve(entity));

    const result = await service.update('s1', { title: 'Advanced Yoga' });

    expect(result.title).toBe('Advanced Yoga');
  });

  it('removes a service', async () => {
    const existing = { id: 's1' };
    repo.findOne.mockResolvedValue(existing);
    repo.remove.mockResolvedValue(undefined);

    await service.remove('s1');

    expect(repo.remove).toHaveBeenCalledWith(existing);
  });
});
