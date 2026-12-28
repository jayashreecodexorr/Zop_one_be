import { Injectable } from '@nestjs/common';
import type { RequestUser } from '@common/types/request-user.types';
import { WorkspaceRepository } from './workspace.repository';
import type { Workspace } from './workspace.types';

@Injectable()
export class WorkspaceService {
  constructor(private readonly workspaceRepository: WorkspaceRepository) {}

  /** A read-only view sees every location of the dealership. */
  async get({ userId, dealerId, type }: RequestUser): Promise<Workspace> {
    if (dealerId === null) {
      return { locations: [] };
    }
    const seesAll =
      type === 'view' || (await this.workspaceRepository.hasAllLocations(userId, dealerId));
    const locations = await this.workspaceRepository.listLocations(
      dealerId,
      seesAll ? undefined : userId,
    );
    return { locations };
  }
}
