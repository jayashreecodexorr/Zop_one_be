import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { APP_CONFIG } from './app.config';

export function setupSwagger(app: NestFastifyApplication): void {
  const { enabled, path, title, description, version } = APP_CONFIG.swagger;
  if (!enabled) {
    return;
  }
  const options = new DocumentBuilder()
    .setTitle(title)
    .setDescription(description)
    .setVersion(version)
    .addBearerAuth()
    .build();
  SwaggerModule.setup(path, app, () => SwaggerModule.createDocument(app, options), {
    swaggerOptions: { persistAuthorization: true },
  });
}
