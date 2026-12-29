import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { createNoteSchema, listNotesSchema, updateNoteSchema } from './dto/note.dto';
import { NOTES_API } from './notes.constants';
import { NotesService } from './notes.service';
import type { CreateNoteDto, ListNotesDto, UpdateNoteDto } from './notes.types';

const { ID, SUMMARY } = NOTES_API;

@ApiTags(NOTES_API.TAG)
@ApiBearerAuth()
@Controller(NOTES_API.ROUTE)
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get()
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.LIST, query: listNotesSchema })
  list(
    @Param(ID, uuidPipe) id: string,
    @Query(new ZodValidationPipe(listNotesSchema)) query: ListNotesDto,
  ) {
    return this.notesService.list(id, query);
  }

  @Post()
  @RequirePermission(PERMISSION.LEADS_UPDATE)
  @ApiDocs({ summary: SUMMARY.CREATE, body: createNoteSchema })
  async create(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(createNoteSchema)) dto: CreateNoteDto,
  ) {
    return new ApiResult(await this.notesService.create(id, dto), MESSAGES.SUCCESS.CREATED);
  }

  @Patch(NOTES_API.NOTE)
  @RequirePermission(PERMISSION.LEADS_UPDATE)
  @ApiDocs({ summary: SUMMARY.UPDATE, body: updateNoteSchema })
  async update(
    @Param(ID, uuidPipe) id: string,
    @Param(NOTES_API.NOTE_ID, uuidPipe) noteId: string,
    @Body(new ZodValidationPipe(updateNoteSchema)) dto: UpdateNoteDto,
  ) {
    return new ApiResult(await this.notesService.update(id, noteId, dto), MESSAGES.SUCCESS.SAVED);
  }
}
