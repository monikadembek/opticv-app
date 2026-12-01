import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { QuotaModule } from '../quota/quota.module.js';
import { CvAssistController } from './cv-assist.controller.js';
import { CvAssistService } from './cv-assist.service.js';

@Module({
  imports: [AiModule, AuthModule, QuotaModule],
  controllers: [CvAssistController],
  providers: [CvAssistService],
})
export class CvAssistModule {}
