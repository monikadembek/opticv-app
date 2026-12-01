import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { plainToInstance, type ClassConstructor } from 'class-transformer';
import { validate, type ValidationError } from 'class-validator';
import type { CvAssistAction, CvAssistResponseMap } from '@opticv/datatypes';
import { CostCalculatorService } from '../ai/services/cost-calculator.service.js';
import { OpenAiService } from '../ai/services/openai.service.js';
import { PromptService } from '../ai/services/prompt.service.js';
import { UsageLogService } from '../ai/services/usage-log.service.js';
import type { PromptType } from '../../generated/prisma/enums.js';
import { QuotaService } from '../quota/quota.service.js';
import {
  ACTION_DTO,
  ACTION_PROMPT_TYPE,
  CV_ASSIST_FAILURE_MESSAGE,
  type ActionDtoMap,
} from './cv-assist.constants.js';
import {
  parseBulletOutput,
  parseSkillsOutput,
  parseSummaryOutput,
} from './cv-assist-output.js';

const FEATURE = 'CV_ASSIST';
const FALLBACK_MODEL = 'gpt-5-mini';

type OutputSchema = {
  name: string;
  input_schema: Record<string, unknown>;
};

function flattenErrors(errors: ValidationError[], parent = ''): string[] {
  return errors.flatMap((error) => {
    const path = parent ? `${parent}.${error.property}` : error.property;
    const own = Object.values(error.constraints ?? {});
    return [...own, ...flattenErrors(error.children ?? [], path)];
  });
}

const listOrNone = (items: string[], prefix = '- '): string =>
  items.length > 0
    ? items.map((item) => `${prefix}${item}`).join('\n')
    : '(none)';

@Injectable()
export class CvAssistService {
  private readonly logger = new Logger(CvAssistService.name);

  constructor(
    private readonly quotaService: QuotaService,
    private readonly promptService: PromptService,
    private readonly openAiService: OpenAiService,
    private readonly costCalculator: CostCalculatorService,
    private readonly usageLogService: UsageLogService,
  ) {}

  async run<A extends CvAssistAction>(
    action: A,
    rawBody: unknown,
    userId: string,
  ): Promise<CvAssistResponseMap[A]> {
    const dto = await this.validateBody(action, rawBody);

    const period = await this.quotaService.resolveTierAndPeriod(userId);
    await this.quotaService.checkAndConsume(
      userId,
      FEATURE,
      period.tier,
      period.periodStart,
      period.periodEnd,
      period.cancelAtPeriodEnd,
    );

    try {
      const promptType = ACTION_PROMPT_TYPE[action];
      const promptVersion =
        await this.promptService.getActivePrompt(promptType);
      const outputSchema = promptVersion.outputSchema as OutputSchema | null;
      const model = promptVersion.modelPreference ?? FALLBACK_MODEL;
      const userPrompt = this.promptService.renderTemplate(
        promptVersion.userPromptTemplate,
        this.buildVars(action, dto),
      );

      const { content, promptTokens, completionTokens } =
        await this.openAiService.generateCompletion(
          promptVersion.systemPrompt,
          userPrompt,
          model,
          outputSchema,
        );

      await this.logUsage(
        userId,
        promptType,
        model,
        promptTokens,
        completionTokens,
      );

      return this.parseOutput(action, content, dto);
    } catch (error: unknown) {
      await this.refund(userId, period.periodStart);
      this.logger.warn(
        `CV assist "${action}" failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new BadGatewayException(CV_ASSIST_FAILURE_MESSAGE);
    }
  }

  private async validateBody<A extends CvAssistAction>(
    action: A,
    rawBody: unknown,
  ): Promise<ActionDtoMap[A]> {
    if (
      typeof rawBody !== 'object' ||
      rawBody === null ||
      Array.isArray(rawBody)
    ) {
      throw new BadRequestException(['Request body must be an object']);
    }
    const dtoClass: ClassConstructor<ActionDtoMap[A]> = ACTION_DTO[action];
    const dto = plainToInstance(dtoClass, rawBody);
    const errors = await validate(dto, { whitelist: true });
    if (errors.length > 0) {
      throw new BadRequestException(flattenErrors(errors));
    }
    return dto;
  }

  private buildVars(
    action: CvAssistAction,
    dto: ActionDtoMap[CvAssistAction],
  ): Record<string, string> {
    switch (action) {
      case 'bullet': {
        const body = dto as ActionDtoMap['bullet'];
        return {
          bullet: body.bullet,
          roleTitle: body.roleTitle || '(not provided)',
          company: body.company || '(not provided)',
          siblingBullets: listOrNone(body.siblingBullets),
        };
      }
      case 'summary': {
        const body = dto as ActionDtoMap['summary'];
        return {
          currentSummary: body.currentSummary || '(empty)',
          experienceJson: JSON.stringify(body.experience),
          skills: body.skills.length > 0 ? body.skills.join(', ') : '(none)',
        };
      }
      case 'skills': {
        const body = dto as ActionDtoMap['skills'];
        return {
          currentSkills:
            body.currentSkills.length > 0
              ? body.currentSkills.join(', ')
              : '(none)',
          roleTitles: listOrNone(body.roleTitles),
          bullets: listOrNone(body.bullets),
        };
      }
    }
  }

  private parseOutput<A extends CvAssistAction>(
    action: A,
    content: string,
    dto: ActionDtoMap[CvAssistAction],
  ): CvAssistResponseMap[A] {
    switch (action) {
      case 'bullet':
        return parseBulletOutput(
          content,
          (dto as ActionDtoMap['bullet']).bullet,
        ) as CvAssistResponseMap[A];
      case 'summary':
        return parseSummaryOutput(
          content,
          (dto as ActionDtoMap['summary']).currentSummary,
        ) as CvAssistResponseMap[A];
      default:
        return parseSkillsOutput(
          content,
          (dto as ActionDtoMap['skills']).currentSkills,
        ) as CvAssistResponseMap[A];
    }
  }

  private async logUsage(
    userId: string,
    promptType: PromptType,
    model: string,
    promptTokens: number,
    completionTokens: number,
  ): Promise<void> {
    try {
      const costUsd = this.costCalculator.calculate(
        model,
        promptTokens,
        completionTokens,
      );
      await this.usageLogService.log({
        userId,
        promptType,
        modelId: model,
        inputTokens: promptTokens,
        outputTokens: completionTokens,
        costUsd,
      });
    } catch (err: unknown) {
      this.logger.error(
        `UsageLog write failed for ${promptType}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private async refund(userId: string, periodStart: Date): Promise<void> {
    try {
      await this.quotaService.refund(userId, FEATURE, periodStart);
    } catch (err: unknown) {
      this.logger.error(
        `CV_ASSIST quota refund failed for user ${userId}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
