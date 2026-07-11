import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  const apiPrefix = configService.get<string>('apiPrefix') || 'api/v1';
  app.setGlobalPrefix(apiPrefix);

  app.use(helmet());
  app.enableCors();

  // Strips unknown properties, rejects requests with extra fields, and
  // auto-transforms payloads into their DTO classes (bonus: validation).
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Bonus: global exception handling with a consistent error shape.
  app.useGlobalFilters(new GlobalExceptionFilter());

  // Wraps every successful response in a consistent { success, data } envelope.
  app.useGlobalInterceptors(new TransformInterceptor());

  // Bonus: Swagger / OpenAPI documentation.
  const swaggerConfig = new DocumentBuilder()
    .setTitle('EN2H Booking Platform API')
    .setDescription(
      'REST API for managing bookable services and customer bookings. ' +
        'Built for the EN2H Software Engineer Intern (NestJS) technical assignment.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      'access-token',
    )
    .addTag('Auth', 'Registration, login and token refresh')
    .addTag('Services', 'Manage bookable services')
    .addTag('Bookings', 'Create and manage customer bookings')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  const port = configService.get<number>('port') || 3000;
  await app.listen(port);

  logger.log(
    `🚀 Application is running on: http://localhost:${port}/${apiPrefix}`,
  );
  logger.log(`📘 Swagger docs available at: http://localhost:${port}/docs`);
}

void bootstrap();
