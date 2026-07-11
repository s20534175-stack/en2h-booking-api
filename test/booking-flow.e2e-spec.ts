import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { GlobalExceptionFilter } from '../src/common/filters/http-exception.filter';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';

describe('Booking flow (e2e)', () => {
  let app: INestApplication<App>;
  const uniqueEmail = `e2e_${Date.now()}@example.com`;
  let accessToken: string;
  let serviceId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.useGlobalInterceptors(new TransformInterceptor());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('/api/v1/health (GET) reports the app is up', () => {
    return request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200)
      .expect((res) => {
        expect(res.body.data.status).toBe('ok');
      });
  });

  it('registers a new user', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ name: 'E2E Tester', email: uniqueEmail, password: 'TestPass1' })
      .expect(201);

    expect(res.body.data.accessToken).toBeDefined();
    accessToken = res.body.data.accessToken;
  });

  it('rejects registration with an invalid email', () => {
    return request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ name: 'Bad', email: 'not-an-email', password: 'TestPass1' })
      .expect(400);
  });

  it('creates a service with a valid token', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/services')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        title: 'E2E Test Service',
        description: 'Created during automated end-to-end testing.',
        duration: 30,
        price: 9.99,
      })
      .expect(201);

    serviceId = res.body.data.id;
    expect(serviceId).toBeDefined();
  });

  it('rejects creating a service without a token', () => {
    return request(app.getHttpServer())
      .post('/api/v1/services')
      .send({
        title: 'Should Fail',
        description: 'No token provided for this request.',
        duration: 30,
        price: 9.99,
      })
      .expect(401);
  });

  it('creates a booking without authentication', () => {
    return request(app.getHttpServer())
      .post('/api/v1/bookings')
      .send({
        customerName: 'E2E Customer',
        customerEmail: 'e2e.customer@example.com',
        customerPhone: '+94771234599',
        serviceId,
        bookingDate: '2999-01-01',
        bookingTime: '09:00',
      })
      .expect(201);
  });

  it('rejects a booking with a past date', () => {
    return request(app.getHttpServer())
      .post('/api/v1/bookings')
      .send({
        customerName: 'E2E Customer',
        customerEmail: 'e2e.customer@example.com',
        customerPhone: '+94771234599',
        serviceId,
        bookingDate: '2000-01-01',
        bookingTime: '09:00',
      })
      .expect(400);
  });

  it('rejects a duplicate booking for the same service/date/time', () => {
    return request(app.getHttpServer())
      .post('/api/v1/bookings')
      .send({
        customerName: 'Another Customer',
        customerEmail: 'another@example.com',
        customerPhone: '+94771234500',
        serviceId,
        bookingDate: '2999-01-01',
        bookingTime: '09:00',
      })
      .expect(409);
  });
});
