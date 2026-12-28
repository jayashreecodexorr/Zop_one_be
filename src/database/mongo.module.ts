import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { APP_CONFIG } from '@config/app.config';

/** Connection only for now. Chat collections come later. */
@Module({ imports: [MongooseModule.forRoot(APP_CONFIG.mongoUrl)] })
export class MongoModule {}
