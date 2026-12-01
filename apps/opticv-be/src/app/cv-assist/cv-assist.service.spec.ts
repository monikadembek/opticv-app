import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import Decimal from 'decimal.js';
import { CostCalculatorService } from '../ai/services/cost-calculator.service.js';
import { OpenAiService } from '../ai/services/openai.service.js';
import { PromptService } from '../ai/services/prompt.service.js';
import { UsageLogService } from '../ai/services/usage-log.service.js';
import { PromptType } from '../../generated/prisma/enums.js';
import { QuotaService } from '../quota/quota.service.js';
import { CvAssistService } from './cv-assist.service.js';

const PERIOD = {
  tier: 'FREE' as const,
  periodStart: new Date('2026-11-01T00:00:00.000Z'),
  periodEnd: null,
  cancelAtPeriodEnd: false,
};

const PROMPT_VERSION = {
  systemPrompt: 'system',
  userPromptTemplate: 'template',
  modelPreference: 'gpt-5-mini',
  outputSchema: { name: 'schema', input_schema: {} },
};

const BULLET_BODY = {
  bullet: 'Worked on the checkout page',
  roleTitle: 'Frontend Developer',
  company: 'Acme',
  siblingBullets: ['Built design system'],
};

describe('CvAssistService', () => {
  let service: CvAssistService;

  const quotaService = {
    resolveTierAndPeriod: jest.fn(),
    checkAndConsume: jest.fn(),
    refund: jest.fn(),
  };
  const promptService = {
    getActivePrompt: jest.fn(),
    renderTemplate: jest.fn(),
  };
  const openAiService = { generateCompletion: jest.fn() };
  const costCalculator = { calculate: jest.fn() };
  const usageLogService = { log: jest.fn() };

  const completion = (content: unknown) => ({
    content: typeof content === 'string' ? content : JSON.stringify(content),
    promptTokens: 100,
    completionTokens: 50,
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    quotaService.resolveTierAndPeriod.mockResolvedValue(PERIOD);
    quotaService.checkAndConsume.mockResolvedValue(undefined);
    quotaService.refund.mockResolvedValue(undefined);
    promptService.getActivePrompt.mockResolvedValue(PROMPT_VERSION);
    promptService.renderTemplate.mockReturnValue('rendered prompt');
    costCalculator.calculate.mockReturnValue(new Decimal('0.001'));
    usageLogService.log.mockResolvedValue(undefined);

    const module = await Test.createTestingModule({
      providers: [
        CvAssistService,
        { provide: QuotaService, useValue: quotaService },
        { provide: PromptService, useValue: promptService },
        { provide: OpenAiService, useValue: openAiService },
        { provide: CostCalculatorService, useValue: costCalculator },
        { provide: UsageLogService, useValue: usageLogService },
      ],
    }).compile();

    service = module.get(CvAssistService);
  });

  it('consumes a CV_ASSIST credit with the resolved period', async () => {
    openAiService.generateCompletion.mockResolvedValue(
      completion({
        variants: [{ text: 'Led checkout rebuild', hasPlaceholder: false }],
      }),
    );

    await service.run('bullet', BULLET_BODY, 'user-1');

    expect(quotaService.checkAndConsume).toHaveBeenCalledWith(
      'user-1',
      'CV_ASSIST',
      'FREE',
      PERIOD.periodStart,
      null,
      false,
    );
  });

  it('rejects an invalid body with 400 before consuming any quota', async () => {
    await expect(
      service.run('bullet', { bullet: '', siblingBullets: 'nope' }, 'user-1'),
    ).rejects.toThrow(BadRequestException);
    await expect(service.run('bullet', null, 'user-1')).rejects.toThrow(
      BadRequestException,
    );

    expect(quotaService.checkAndConsume).not.toHaveBeenCalled();
  });

  it('renders the bullet template with the role context and sibling bullets', async () => {
    openAiService.generateCompletion.mockResolvedValue(
      completion({
        variants: [{ text: 'Led checkout rebuild', hasPlaceholder: false }],
      }),
    );

    await service.run('bullet', BULLET_BODY, 'user-1');

    expect(promptService.getActivePrompt).toHaveBeenCalledWith(
      PromptType.ASSIST_BULLET,
    );
    expect(promptService.renderTemplate).toHaveBeenCalledWith('template', {
      bullet: 'Worked on the checkout page',
      roleTitle: 'Frontend Developer',
      company: 'Acme',
      siblingBullets: '- Built design system',
    });
    expect(openAiService.generateCompletion).toHaveBeenCalledWith(
      'system',
      'rendered prompt',
      'gpt-5-mini',
      PROMPT_VERSION.outputSchema,
    );
  });

  it('renders the summary template with experience JSON and skills', async () => {
    openAiService.generateCompletion.mockResolvedValue(
      completion({ variants: [{ angle: 'Identity-led', text: 'Developer.' }] }),
    );
    const experience = [
      {
        title: 'Dev',
        company: null,
        startDate: '2020-01',
        endDate: null,
        current: true,
        bullets: ['Built X'],
      },
    ];

    await service.run(
      'summary',
      { currentSummary: null, experience, skills: ['Angular', 'NestJS'] },
      'user-1',
    );

    expect(promptService.renderTemplate).toHaveBeenCalledWith('template', {
      currentSummary: '(empty)',
      experienceJson: JSON.stringify(experience),
      skills: 'Angular, NestJS',
    });
  });

  it('renders the skills template and filters suggested skills', async () => {
    openAiService.generateCompletion.mockResolvedValue(
      completion({ skills: ['Docker', 'angular'] }),
    );

    const result = await service.run(
      'skills',
      { currentSkills: ['Angular'], roleTitles: ['Dev'], bullets: ['Built X'] },
      'user-1',
    );

    expect(promptService.renderTemplate).toHaveBeenCalledWith('template', {
      currentSkills: 'Angular',
      roleTitles: '- Dev',
      bullets: '- Built X',
    });
    expect(result).toEqual({ skills: ['Docker'] });
  });

  it('logs usage and returns the normalized response on success', async () => {
    openAiService.generateCompletion.mockResolvedValue(
      completion({
        variants: [
          { text: ' Led checkout rebuild ', hasPlaceholder: false },
          { text: 'worked on the checkout page', hasPlaceholder: false },
        ],
      }),
    );

    const result = await service.run('bullet', BULLET_BODY, 'user-1');

    expect(result).toEqual({
      variants: [{ text: 'Led checkout rebuild', hasPlaceholder: false }],
    });
    expect(usageLogService.log).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        promptType: PromptType.ASSIST_BULLET,
        modelId: 'gpt-5-mini',
        inputTokens: 100,
        outputTokens: 50,
      }),
    );
    expect(quotaService.refund).not.toHaveBeenCalled();
  });

  it('refunds without logging usage and returns 502 when OpenAI fails', async () => {
    openAiService.generateCompletion.mockRejectedValue(new Error('timeout'));

    await expect(service.run('bullet', BULLET_BODY, 'user-1')).rejects.toThrow(
      BadGatewayException,
    );

    expect(quotaService.refund).toHaveBeenCalledWith(
      'user-1',
      'CV_ASSIST',
      PERIOD.periodStart,
    );
    expect(usageLogService.log).not.toHaveBeenCalled();
  });

  it.each([
    ['invalid JSON', 'not json'],
    ['schema-violating output', { variants: [{ text: 42 }] }],
  ])('logs usage, refunds and returns 502 on %s', async (_label, content) => {
    openAiService.generateCompletion.mockResolvedValue(completion(content));

    await expect(service.run('bullet', BULLET_BODY, 'user-1')).rejects.toThrow(
      BadGatewayException,
    );

    expect(usageLogService.log).toHaveBeenCalled();
    expect(quotaService.refund).toHaveBeenCalled();
  });

  it('still returns 502 when the refund itself fails', async () => {
    openAiService.generateCompletion.mockRejectedValue(new Error('timeout'));
    quotaService.refund.mockRejectedValue(new Error('db down'));

    await expect(service.run('bullet', BULLET_BODY, 'user-1')).rejects.toThrow(
      BadGatewayException,
    );
  });

  it('does not fail the request when the usage log write fails', async () => {
    openAiService.generateCompletion.mockResolvedValue(
      completion({
        variants: [{ text: 'Led checkout rebuild', hasPlaceholder: false }],
      }),
    );
    usageLogService.log.mockRejectedValue(new Error('db down'));

    await expect(service.run('bullet', BULLET_BODY, 'user-1')).resolves.toEqual(
      {
        variants: [{ text: 'Led checkout rebuild', hasPlaceholder: false }],
      },
    );
  });

  it('propagates quota errors without refunding', async () => {
    quotaService.checkAndConsume.mockRejectedValue(
      new ForbiddenException({ code: 'QUOTA_EXCEEDED' }),
    );

    await expect(service.run('bullet', BULLET_BODY, 'user-1')).rejects.toThrow(
      ForbiddenException,
    );

    expect(quotaService.refund).not.toHaveBeenCalled();
    expect(openAiService.generateCompletion).not.toHaveBeenCalled();
  });
});
