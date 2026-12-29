import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { IMPORT_FILE_MODEL } from './imports.constants';
import type { ImportFile } from './imports.types';

/** Uploaded files, read into rows, wait in MongoDB for their import; MongoDB deletes them at expireAt. */
@Injectable()
export class ImportFileRepository {
  constructor(@InjectModel(IMPORT_FILE_MODEL) private readonly files: Model<ImportFile>) {}

  async save(file: ImportFile): Promise<void> {
    await this.files.create(file);
  }

  /** Only the user who uploaded a file can use it. */
  find(id: string, dealerId: string, userId: string): Promise<ImportFile | null> {
    return this.files.findOne({ _id: id, dealerId, userId }).lean<ImportFile>().exec();
  }

  /** Removed once imported, so the same file cannot be imported twice by mistake. */
  async remove(id: string): Promise<void> {
    await this.files.deleteOne({ _id: id });
  }

  async removeAll(dealerId: string): Promise<void> {
    await this.files.deleteMany({ dealerId });
  }
}
