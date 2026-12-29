import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { RESTRICTED_RECORDS } from '../records/records.constants';
import { RecordsService } from '../records/records.service';
import { NotesRepository } from './notes.repository';
import type {
  CreateNoteDto,
  LeadNote,
  ListNotesDto,
  NoteItem,
  NoteRow,
  UpdateNoteDto,
} from './notes.types';

/** Staff notes on a lead and its records. Notes never go to the customer. */
@Injectable()
export class NotesService {
  constructor(
    private readonly notesRepository: NotesRepository,
    private readonly recordsService: RecordsService,
  ) {}

  async list(leadId: string, filter: ListNotesDto): Promise<LeadNote[]> {
    await this.recordsService.lead(leadId);
    const hidden = (await this.recordsService.canSeeCredit()) ? [] : [...RESTRICTED_RECORDS];
    return this.toNotes(await this.notesRepository.list(leadId, filter, hidden));
  }

  async create(leadId: string, dto: CreateNoteDto): Promise<LeadNote> {
    await this.recordsService.lead(leadId);
    const recordId = dto.recordId ?? leadId;
    await this.assertAccess(dto.recordType);
    await this.recordsService.assertBelongs(dto.recordType, recordId, leadId);
    await this.recordsService.assertMembers(dto.mentionedUserIds);
    // Only a note on the lead itself can be the pinned one of the lead page
    const isPinned = dto.isPinned && dto.recordType === 'lead';
    const note = { ...dto, leadId, recordId, isPinned };
    return this.one(await this.notesRepository.create(note, this.recordsService.actorId));
  }

  async update(leadId: string, id: string, dto: UpdateNoteDto): Promise<LeadNote> {
    await this.recordsService.lead(leadId);
    const note = await this.notesRepository.find(id, leadId);
    if (!note) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    await this.assertAccess(note.recordType);
    if (dto.body !== undefined && note.authorId !== this.recordsService.actorId) {
      throw new AppException(ERROR_CODE.FORBIDDEN, MESSAGES.DETAIL.NOTE_AUTHOR);
    }
    await this.recordsService.assertMembers(dto.mentionedUserIds ?? []);
    return this.one(await this.notesRepository.update(note, dto, this.recordsService.actorId));
  }

  /** Notes of the records by record id, for the modules that show them in their own response. */
  async notesOf(recordIds: string[]): Promise<Map<string, NoteItem[]>> {
    const rows = await this.notesRepository.listOf(recordIds);
    const nameOf = await this.recordsService.nameOf(rows.map(({ authorId }) => authorId));
    const notes = new Map<string, NoteItem[]>();
    for (const { id, recordId, body, authorId, createdAt } of rows) {
      const item = { id, body, author: nameOf(authorId), at: createdAt };
      notes.set(recordId ?? '', [...(notes.get(recordId ?? '') ?? []), item]);
    }
    return notes;
  }

  private async assertAccess(recordType: string): Promise<void> {
    if (RESTRICTED_RECORDS.includes(recordType) && !(await this.recordsService.canSeeCredit())) {
      throw new AppException(ERROR_CODE.FORBIDDEN);
    }
  }

  private async one(row: NoteRow): Promise<LeadNote> {
    const [note] = await this.toNotes([row]);
    if (!note) {
      throw new AppException(ERROR_CODE.INTERNAL_ERROR);
    }
    return note;
  }

  private async toNotes(rows: NoteRow[]): Promise<LeadNote[]> {
    const { actorId } = this.recordsService;
    const nameOf = await this.recordsService.nameOf(
      rows.flatMap(({ authorId, mentionedUserIds }) => [authorId, ...mentionedUserIds]),
    );
    return rows.map((row) => ({
      id: row.id,
      recordType: row.recordType,
      recordId: row.recordId,
      body: row.body,
      author: nameOf(row.authorId),
      isPinned: row.isPinned,
      isMine: row.authorId === actorId,
      mentions: row.mentionedUserIds.map((id) => ({ id, name: nameOf(id) })),
      at: row.createdAt,
    }));
  }
}
