import { BadRequestException, ParseEnumPipe } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import type { UserModel } from '../../generated/prisma/models.js';
import { SupabaseGuard } from '../auth/supabase.guard.js';
import { AssistThrottlerGuard } from '../throttler/assist-throttler.guard.js';
import { CvAssistActionParam } from './cv-assist.constants.js';
import { CvAssistController } from './cv-assist.controller.js';
import { CvAssistService } from './cv-assist.service.js';

describe('CvAssistController', () => {
  let controller: CvAssistController;
  const cvAssistService = { run: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [CvAssistController],
      providers: [{ provide: CvAssistService, useValue: cvAssistService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(AssistThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(CvAssistController);
  });

  it('delegates to the service with the action, body and user id', async () => {
    const response = { skills: ['Docker'] };
    cvAssistService.run.mockResolvedValue(response);
    const body = { currentSkills: [], roleTitles: [], bullets: ['Built X'] };

    const result = await controller.assist('skills', body, {
      id: 'user-1',
    } as UserModel);

    expect(cvAssistService.run).toHaveBeenCalledWith('skills', body, 'user-1');
    expect(result).toBe(response);
  });

  it('rejects an unknown action with 400 through ParseEnumPipe', async () => {
    const pipe = new ParseEnumPipe(CvAssistActionParam);
    const transform = (value: string) =>
      pipe.transform(value as unknown as typeof CvAssistActionParam, {
        type: 'param',
        data: 'action',
      });

    await expect(transform('polish')).rejects.toThrow(BadRequestException);
    await expect(transform('bullet')).resolves.toBe('bullet');
  });

  it('applies SupabaseGuard on the controller and AssistThrottlerGuard on the route', () => {
    const classGuards = Reflect.getMetadata(
      GUARDS_METADATA,
      CvAssistController,
    );
    const routeGuards = Reflect.getMetadata(
      GUARDS_METADATA,
      CvAssistController.prototype.assist,
    );

    expect(classGuards).toContain(SupabaseGuard);
    expect(routeGuards).toContain(AssistThrottlerGuard);
  });
});
