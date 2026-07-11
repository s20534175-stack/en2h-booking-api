import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { User } from './entities/user.entity';

const createMockRepo = () => ({
  create: jest.fn(),
  save: jest.fn(),
  findOne: jest.fn(),
  update: jest.fn(),
});

describe('AuthService', () => {
  let service: AuthService;
  let repo: ReturnType<typeof createMockRepo>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: createMockRepo() },
        {
          provide: JwtService,
          useValue: {
            signAsync: jest.fn().mockResolvedValue('signed.jwt.token'),
            verifyAsync: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('test-value') },
        },
      ],
    }).compile();

    service = module.get(AuthService);
    repo = module.get(getRepositoryToken(User));
  });

  afterEach(() => jest.clearAllMocks());

  describe('register', () => {
    it('throws ConflictException when the email is already taken', async () => {
      repo.findOne.mockResolvedValue({ id: 'existing' });

      await expect(
        service.register({
          name: 'Jane',
          email: 'jane@example.com',
          password: 'StrongP@ss1',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('creates a user and returns tokens', async () => {
      repo.findOne.mockResolvedValue(null);
      repo.create.mockImplementation((dto) => dto);
      repo.save.mockImplementation((entity) =>
        Promise.resolve({
          id: 'user-1',
          createdAt: new Date(),
          ...entity,
        }),
      );
      repo.update.mockResolvedValue(undefined);

      const result = await service.register({
        name: 'Jane',
        email: 'jane@example.com',
        password: 'StrongP@ss1',
      });

      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.user.email).toBe('jane@example.com');
    });
  });

  describe('login', () => {
    it('throws UnauthorizedException when the user does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@example.com', password: 'whatever1' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when the password is wrong', async () => {
      const passwordHash = await bcrypt.hash('CorrectPass1', 10);
      repo.findOne.mockResolvedValue({
        id: 'user-1',
        email: 'jane@example.com',
        passwordHash,
      });

      await expect(
        service.login({ email: 'jane@example.com', password: 'WrongPass1' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('returns tokens on valid credentials', async () => {
      const passwordHash = await bcrypt.hash('CorrectPass1', 10);
      repo.findOne.mockResolvedValue({
        id: 'user-1',
        email: 'jane@example.com',
        passwordHash,
        createdAt: new Date(),
      });
      repo.update.mockResolvedValue(undefined);

      const result = await service.login({
        email: 'jane@example.com',
        password: 'CorrectPass1',
      });

      expect(result.accessToken).toBe('signed.jwt.token');
    });
  });
});
