import { describe, expect, it, vi } from 'vitest';
import { PrintLogoService } from './print-logo.service';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff]);

function service(fileId: number | null, image: { bytes: Buffer; mime: 'image/png' | 'image/jpeg' } | null) {
  const profile = { getLogoFileId: vi.fn(async () => fileId) };
  const files = { readOwnedImage: vi.fn(async () => image) };
  return { logos: new PrintLogoService(profile, files), profile, files };
}

describe('PrintLogoService', () => {
  it("reads the adviser's own profile logo, by owner and file id", async () => {
    const { logos, profile, files } = service(12, { bytes: PNG, mime: 'image/png' });

    await expect(logos.forAdviser(7)).resolves.toEqual({ bytes: PNG, format: 'png' });
    expect(profile.getLogoFileId).toHaveBeenCalledWith(7);
    expect(files.readOwnedImage).toHaveBeenCalledWith(7, 12);
  });

  it('names a JPEG logo jpg', async () => {
    const { logos } = service(12, { bytes: JPEG, mime: 'image/jpeg' });

    await expect(logos.forAdviser(7)).resolves.toEqual({ bytes: JPEG, format: 'jpg' });
  });

  it('has no logo without a profile logo, or when the file is not readable as theirs', async () => {
    const none = service(null, null);
    await expect(none.logos.forAdviser(7)).resolves.toBeUndefined();
    expect(none.files.readOwnedImage).not.toHaveBeenCalled();

    await expect(service(12, null).logos.forAdviser(7)).resolves.toBeUndefined();
  });
});
