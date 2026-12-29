import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import fastifyCookie from '@fastify/cookie';
import fastifyMultipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { LIMITS } from '@common/constants';
import { APP_CONFIG, UPLOADS_CONFIG } from '@config/app.config';
import { setupSwagger } from '@config/swagger.config';
import { registerPartnerLimitHook } from '@middleware/partner-limit.hook';
import { registerApiCaseHook } from '@middleware/api-case.hook';
import { TenantContext } from '@middleware/tenant-context';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
  app.setGlobalPrefix(APP_CONFIG.apiPrefix);
  app.enableCors({
    origin: APP_CONFIG.appUrl,
    credentials: true,
    methods: APP_CONFIG.corsMethods,
  });
  app.enableShutdownHooks();
  await app.register(fastifyCookie);
  await app.register(fastifyMultipart, { limits: { files: 1, fileSize: LIMITS.LOGO_MAX_BYTES } });

  const uploads = resolve(UPLOADS_CONFIG.directory);
  await mkdir(resolve(uploads, UPLOADS_CONFIG.logoFolder), { recursive: true });
  await app.register(fastifyStatic, { root: uploads, prefix: UPLOADS_CONFIG.routePrefix });

  registerApiCaseHook(app.getHttpAdapter().getInstance());
  registerPartnerLimitHook(app.getHttpAdapter().getInstance());

  // Runs after body parsing, so the context stays available in guards, services and repositories
  const tenantContext = app.get(TenantContext);
  app
    .getHttpAdapter()
    .getInstance()
    .addHook('preHandler', (request, _reply, done) => {
      tenantContext.run(request.ip, done);
    });

  setupSwagger(app);
  await app.listen(APP_CONFIG.port, APP_CONFIG.host);
}

void bootstrap();
