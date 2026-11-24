import { Controller, Get, Query } from '@nestjs/common';
import { type SchoolType } from '@oriachad/shared';
import { Public } from '../access/decorators';
import { type EstablishmentOption, EstablishmentsService } from './establishments.service';

@Controller('establishments')
export class EstablishmentsController {
  constructor(private readonly establishmentsService: EstablishmentsService) {}

  @Public()
  @Get('wilayas')
  getWilayas(): Promise<string[]> {
    return this.establishmentsService.getWilayas();
  }

  @Public()
  @Get('communes')
  getCommunes(@Query('wilaya') wilaya?: string): Promise<string[]> {
    return this.establishmentsService.getCommunes(wilaya);
  }

  @Public()
  @Get()
  getEstablishments(
    @Query('wilaya') wilaya?: string,
    @Query('commune') commune?: string,
    @Query('schoolType') schoolType?: SchoolType,
  ): Promise<EstablishmentOption[]> {
    return this.establishmentsService.getEstablishments(wilaya, commune, schoolType);
  }
}
