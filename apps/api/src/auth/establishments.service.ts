import { Injectable } from '@nestjs/common';
import { type SchoolType } from '@oriachad/shared';
import { type EstablishmentRow, EstablishmentsRepository } from './establishments.repository';

export type { EstablishmentRow as EstablishmentOption };

@Injectable()
export class EstablishmentsService {
  constructor(private readonly establishmentsRepo: EstablishmentsRepository) {}

  getWilayas(): Promise<string[]> {
    return this.establishmentsRepo.findDistinctWilayas();
  }

  getCommunes(wilaya?: string): Promise<string[]> {
    if (!wilaya) return Promise.resolve([]);
    return this.establishmentsRepo.findDistinctCommunes(wilaya);
  }

  getEstablishments(
    wilaya?: string,
    commune?: string,
    schoolType?: SchoolType,
  ): Promise<EstablishmentRow[]> {
    return this.establishmentsRepo.findFiltered({ wilaya, commune, schoolType });
  }
}
