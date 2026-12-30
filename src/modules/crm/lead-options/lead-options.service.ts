import { Injectable } from '@nestjs/common';
import type { LeadOptionKind } from '@prisma/client';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { TenantContext } from '@middleware/tenant-context';
import { JourneyService } from '../journey/journey.service';
import { FIXED_OPTIONS } from './fixed-options.constants';
import { OPTION_KINDS, OPTION_LIMITS, PARENT_KINDS } from './lead-options.constants';
import { LeadOptionsRepository } from './lead-options.repository';
import type {
  AddedOption,
  AddOptionDto,
  OptionChoices,
  OptionLabels,
  OptionLists,
  OptionRow,
} from './lead-options.types';
import {
  childOption,
  findOption,
  knownOptions,
  optionsUnder,
  toNewOption,
} from './lead-options.util';

const invalid = (detail: string) => new AppException(ERROR_CODE.VALIDATION_FAILED, detail);

const toAdded = ({ kind, code, label, parentCode }: OptionRow, isNew: boolean): AddedOption => ({
  kind,
  code,
  label,
  parentCode: parentCode || null,
  isNew,
});

/** The choices of the lead screens: lists each dealership adds to, and lists that are fixed. */
@Injectable()
export class LeadOptionsService {
  constructor(
    private readonly leadOptionsRepository: LeadOptionsRepository,
    private readonly journeyService: JourneyService,
    private readonly context: TenantContext,
  ) {}

  list(kind: LeadOptionKind): Promise<OptionRow[]> {
    return this.leadOptionsRepository.list(kind);
  }

  async lists(): Promise<OptionLists> {
    const [rows, steps] = await Promise.all([
      this.leadOptionsRepository.list(),
      this.journeyService.steps(),
    ]);
    const lists: OptionLists = {
      ...FIXED_OPTIONS,
      journey_stage: steps.map(({ code, label }) => ({ code, label })),
    };
    for (const kind of OPTION_KINDS) {
      lists[kind] = rows
        .filter((row) => row.kind === kind)
        .map(({ code, label, parentCode }) => ({
          code,
          label,
          ...(PARENT_KINDS[kind] ? { parentCode: parentCode || null } : {}),
        }));
    }
    return lists;
  }

  /** The same name in other spacing, case or punctuation gives the entry that is already there. */
  async add({ kind, label, parentCode }: AddOptionDto): Promise<AddedOption> {
    await this.assertParentOf(kind, parentCode);
    const options = await this.list(kind);
    const existing = findOption(optionsUnder(options, parentCode), label);
    if (existing) {
      return toAdded(existing, false);
    }
    if (options.length >= OPTION_LIMITS.LIST_MAX) {
      throw invalid(MESSAGES.DETAIL.OPTIONS_FULL);
    }
    const { originUserId, userId } = this.context.user;
    const added = await this.leadOptionsRepository.add(
      [childOption(toNewOption(kind, label), options, parentCode)],
      originUserId ?? userId,
    );
    // Read again: someone else may have added it in the same moment
    const saved = findOption(optionsUnder(await this.list(kind), parentCode), label);
    if (!saved) {
      throw new AppException(ERROR_CODE.INTERNAL_ERROR);
    }
    return toAdded(saved, added > 0);
  }

  /** Refuses a code that is not in the list; returns the labels of the list by code. */
  async assertCodes(kind: LeadOptionKind, codes: readonly string[]): Promise<OptionLabels> {
    if (!codes.length) {
      return new Map();
    }
    const labels = new Map((await this.list(kind)).map(({ code, label }) => [code, label]));
    if (codes.some((code) => !labels.has(code))) {
      throw invalid(MESSAGES.DETAIL.OPTION_INVALID);
    }
    return labels;
  }

  /** Refuses a choice of a record that is not in its list; empty choices are fine. */
  async assertChoices(choices: OptionChoices): Promise<void> {
    for (const kind of OPTION_KINDS) {
      const codes = [choices[kind] ?? []].flat();
      await this.assertCodes(kind, codes);
      await this.assertSameParent(kind, codes, choices);
    }
  }

  /** A subsource or campaign of another source, or a model of another make, is refused. */
  private async assertSameParent(
    kind: LeadOptionKind,
    codes: readonly string[],
    choices: OptionChoices,
  ): Promise<void> {
    const parentKind = PARENT_KINDS[kind];
    const parent = parentKind && choices[parentKind];
    if (!codes.length || typeof parent !== 'string') {
      return;
    }
    const own = optionsUnder(await this.list(kind), parent).map(({ code }) => code);
    if (codes.some((code) => !own.includes(code))) {
      throw invalid(MESSAGES.DETAIL.OPTION_PARENT);
    }
  }

  private async assertParentOf(kind: LeadOptionKind, parentCode?: string | null): Promise<void> {
    if (!parentCode) {
      return;
    }
    const parentKind = PARENT_KINDS[kind];
    if (!parentKind) {
      throw invalid(MESSAGES.DETAIL.OPTION_PARENT);
    }
    await this.assertCodes(parentKind, [parentCode]);
  }

  /** Adds the known entries with these codes that the list does not have yet. */
  async ensureKnown(kind: LeadOptionKind, codes: readonly string[]): Promise<void> {
    const options = knownOptions(kind, codes);
    if (options.length) {
      await this.leadOptionsRepository.add(options, this.context.user.userId);
    }
  }
}
