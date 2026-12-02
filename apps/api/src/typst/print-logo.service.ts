import { Inject, Injectable } from '@nestjs/common';
import { MIME } from '@oriachad/shared';
import { FilesService } from '../files/files.service';
import { ProfileService } from '../profile/profile.service';
import type { PrintImage } from './typst-renderer';

/**
 * The establishment logo a document prints, read server-side for its owner: the logo file the
 * adviser saved in their profile, only if it is their own PNG/JPEG image. Never a client path.
 */
@Injectable()
export class PrintLogoService {
  constructor(
    @Inject(ProfileService) private readonly profile: Pick<ProfileService, 'getLogoFileId'>,
    @Inject(FilesService) private readonly files: Pick<FilesService, 'readOwnedImage'>,
  ) {}

  async forAdviser(adviserId: number): Promise<PrintImage | undefined> {
    const fileId = await this.profile.getLogoFileId(adviserId);
    if (fileId === null) return undefined;
    const image = await this.files.readOwnedImage(adviserId, fileId);
    if (!image) return undefined;
    return { bytes: image.bytes, format: image.mime === MIME.PNG ? 'png' : 'jpg' };
  }
}
