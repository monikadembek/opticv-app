import { ApiProperty } from '@nestjs/swagger';
import { Transform, TransformFnParams, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  CV_ASSIST_LIMITS,
  type AssistBulletRequest,
  type AssistSkillsRequest,
  type AssistSummaryExperience,
  type AssistSummaryRequest,
} from '@opticv/datatypes';

// Only trims strings so that non-string input reaches @IsString and yields a 400.
const trimIfString = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimEachString = ({ value }: TransformFnParams): unknown =>
  Array.isArray(value)
    ? value.map((item: unknown) =>
        typeof item === 'string' ? item.trim() : item,
      )
    : value;

export class AssistBulletDto implements AssistBulletRequest {
  @ApiProperty({ example: 'Worked on the checkout page' })
  @Transform(trimIfString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(CV_ASSIST_LIMITS.bulletMaxChars)
  bullet!: string;

  @ApiProperty({ nullable: true, example: 'Frontend Developer' })
  @Transform(trimIfString)
  @IsOptional()
  @IsString()
  @MaxLength(CV_ASSIST_LIMITS.roleFieldMaxChars)
  roleTitle!: string | null;

  @ApiProperty({ nullable: true, example: 'Acme Corp' })
  @Transform(trimIfString)
  @IsOptional()
  @IsString()
  @MaxLength(CV_ASSIST_LIMITS.roleFieldMaxChars)
  company!: string | null;

  @ApiProperty({ type: [String] })
  @Transform(trimEachString)
  @IsArray()
  @ArrayMaxSize(CV_ASSIST_LIMITS.siblingBulletsMax)
  @IsString({ each: true })
  @MaxLength(CV_ASSIST_LIMITS.bulletMaxChars, { each: true })
  siblingBullets!: string[];
}

export class AssistSummaryExperienceDto implements AssistSummaryExperience {
  @ApiProperty({ nullable: true, example: 'Frontend Developer' })
  @Transform(trimIfString)
  @IsOptional()
  @IsString()
  @MaxLength(CV_ASSIST_LIMITS.roleFieldMaxChars)
  title!: string | null;

  @ApiProperty({ nullable: true, example: 'Acme Corp' })
  @Transform(trimIfString)
  @IsOptional()
  @IsString()
  @MaxLength(CV_ASSIST_LIMITS.roleFieldMaxChars)
  company!: string | null;

  @ApiProperty({ nullable: true, example: '2021-03' })
  @IsOptional()
  @IsString()
  @MaxLength(CV_ASSIST_LIMITS.roleFieldMaxChars)
  startDate!: string | null;

  @ApiProperty({ nullable: true, example: '2024-01' })
  @IsOptional()
  @IsString()
  @MaxLength(CV_ASSIST_LIMITS.roleFieldMaxChars)
  endDate!: string | null;

  @ApiProperty()
  @IsBoolean()
  current!: boolean;

  @ApiProperty({ type: [String] })
  @Transform(trimEachString)
  @IsArray()
  @ArrayMaxSize(CV_ASSIST_LIMITS.summaryBulletsPerRoleMax)
  @IsString({ each: true })
  @MaxLength(CV_ASSIST_LIMITS.bulletMaxChars, { each: true })
  bullets!: string[];
}

export class AssistSummaryDto implements AssistSummaryRequest {
  @ApiProperty({ nullable: true })
  @Transform(trimIfString)
  @IsOptional()
  @IsString()
  @MaxLength(CV_ASSIST_LIMITS.summaryMaxChars)
  currentSummary!: string | null;

  @ApiProperty({ type: [AssistSummaryExperienceDto] })
  @IsArray()
  @ArrayMaxSize(CV_ASSIST_LIMITS.summaryRolesMax)
  @ValidateNested({ each: true })
  @Type(() => AssistSummaryExperienceDto)
  experience!: AssistSummaryExperienceDto[];

  @ApiProperty({ type: [String] })
  @Transform(trimEachString)
  @IsArray()
  @ArrayMaxSize(CV_ASSIST_LIMITS.summarySkillsMax)
  @IsString({ each: true })
  @MaxLength(CV_ASSIST_LIMITS.skillMaxChars, { each: true })
  skills!: string[];
}

export class AssistSkillsDto implements AssistSkillsRequest {
  @ApiProperty({ type: [String] })
  @Transform(trimEachString)
  @IsArray()
  @ArrayMaxSize(CV_ASSIST_LIMITS.skillsCurrentMax)
  @IsString({ each: true })
  @MaxLength(CV_ASSIST_LIMITS.skillMaxChars, { each: true })
  currentSkills!: string[];

  @ApiProperty({ type: [String] })
  @Transform(trimEachString)
  @IsArray()
  @ArrayMaxSize(CV_ASSIST_LIMITS.skillsRoleTitlesMax)
  @IsString({ each: true })
  @MaxLength(CV_ASSIST_LIMITS.roleFieldMaxChars, { each: true })
  roleTitles!: string[];

  @ApiProperty({ type: [String] })
  @Transform(trimEachString)
  @IsArray()
  @ArrayMaxSize(CV_ASSIST_LIMITS.skillsBulletsMax)
  @IsString({ each: true })
  @MaxLength(CV_ASSIST_LIMITS.bulletMaxChars, { each: true })
  bullets!: string[];
}
