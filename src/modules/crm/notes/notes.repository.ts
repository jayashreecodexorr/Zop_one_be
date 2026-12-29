import { Injectable } from '@nestjs/common';
import { LeadLogType } from '@prisma/client';
import type { TenantTx } from '@common/types/repository.types';
import { BaseRepository } from '@database/base.repository';
import type { ListNotesDto, NewNote, NoteRow, UpdateNoteDto } from './notes.types';

const PINNED_FIRST = [{ isPinned: 'desc' as const }, { createdAt: 'desc' as const }];

/** Lead notes are found through their lead, which this.db limits to the dealership. */
@Injectable()
export class NotesRepository extends BaseRepository {
  list(leadId: string, filter: ListNotesDto, hidden: string[]): Promise<NoteRow[]> {
    return this.db.leadNote.findMany({
      where: { AND: [{ leadId }, filter, { recordType: { notIn: hidden } }] },
      orderBy: PINNED_FIRST,
    });
  }

  listOf(recordIds: string[]): Promise<NoteRow[]> {
    return this.db.leadNote.findMany({
      where: { recordId: { in: recordIds } },
      orderBy: { createdAt: 'desc' },
    });
  }

  find(id: string, leadId: string): Promise<NoteRow | null> {
    return this.db.leadNote.findFirst({ where: { id, leadId } });
  }

  create(note: NewNote, actorId: string): Promise<NoteRow> {
    return this.db.$transaction(async (tx) => {
      if (note.isPinned) {
        await this.unpin(tx, note.leadId, actorId);
      }
      return tx.leadNote.create({ data: { ...note, authorId: actorId } });
    });
  }

  update(note: NoteRow, dto: UpdateNoteDto, actorId: string): Promise<NoteRow> {
    return this.db.$transaction(async (tx) => {
      if (dto.isPinned && !note.isPinned) {
        await this.unpin(tx, note.leadId, actorId);
      }
      return tx.leadNote.update({ where: { id: note.id }, data: dto });
    });
  }

  /** One pinned note per lead; the log says that a new one was pinned. */
  private async unpin(tx: TenantTx, leadId: string, actorId: string): Promise<void> {
    await tx.leadNote.updateMany({ where: { leadId, isPinned: true }, data: { isPinned: false } });
    await tx.leadLog.create({ data: { leadId, actorId, type: LeadLogType.note_pinned } });
  }
}
