import type { ClassConstructor } from 'class-transformer';
import type { CvAssistAction } from '@opticv/datatypes';
import { PromptType } from '../../generated/prisma/enums.js';
import {
  AssistBulletDto,
  AssistSkillsDto,
  AssistSummaryDto,
} from './dto/cv-assist-request.dto.js';

export const CvAssistActionParam = {
  bullet: 'bullet',
  summary: 'summary',
  skills: 'skills',
} as const satisfies Record<CvAssistAction, CvAssistAction>;

export const ACTION_PROMPT_TYPE: Record<CvAssistAction, PromptType> = {
  bullet: PromptType.ASSIST_BULLET,
  summary: PromptType.ASSIST_SUMMARY,
  skills: PromptType.ASSIST_SKILLS,
};

export type ActionDtoMap = {
  bullet: AssistBulletDto;
  summary: AssistSummaryDto;
  skills: AssistSkillsDto;
};

export const ACTION_DTO: {
  [A in CvAssistAction]: ClassConstructor<ActionDtoMap[A]>;
} = {
  bullet: AssistBulletDto,
  summary: AssistSummaryDto,
  skills: AssistSkillsDto,
};

export const CV_ASSIST_FAILURE_MESSAGE = 'Could not generate suggestions';
