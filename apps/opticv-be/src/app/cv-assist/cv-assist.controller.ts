import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseEnumPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { CvAssistAction, CvAssistResponseMap } from '@opticv/datatypes';
import { SupabaseGuard } from '../auth/supabase.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { UserModel } from '../../generated/prisma/models.js';
import { AssistThrottlerGuard } from '../throttler/assist-throttler.guard.js';
import { CvAssistActionParam } from './cv-assist.constants.js';
import { CvAssistService } from './cv-assist.service.js';

@ApiTags('cv-assist')
@ApiBearerAuth()
@Controller('cv-assist')
@UseGuards(SupabaseGuard)
export class CvAssistController {
  constructor(private readonly cvAssistService: CvAssistService) {}

  @Post(':action')
  @HttpCode(200)
  @UseGuards(AssistThrottlerGuard)
  @ApiOperation({
    summary: 'Generate AI suggestions for a single CV builder field',
  })
  @ApiParam({ name: 'action', enum: Object.values(CvAssistActionParam) })
  @ApiBody({
    description:
      'AssistBulletDto, AssistSummaryDto or AssistSkillsDto, depending on the action',
  })
  @ApiResponse({ status: 200, description: 'Suggestions generated' })
  @ApiResponse({ status: 400, description: 'Invalid action or request body' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'CV_ASSIST quota exceeded' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  @ApiResponse({
    status: 502,
    description: 'AI generation failed; the credit was refunded',
  })
  assist(
    @Param('action', new ParseEnumPipe(CvAssistActionParam))
    action: CvAssistAction,
    @Body() body: unknown,
    @CurrentUser() user: UserModel,
  ): Promise<CvAssistResponseMap[CvAssistAction]> {
    return this.cvAssistService.run(action, body, user.id);
  }
}
