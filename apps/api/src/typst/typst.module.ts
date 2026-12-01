import { Module } from '@nestjs/common';
import { TypstRenderer } from './typst-renderer';

/** One Typst compiler worker for the whole API; import this module where reports are rendered. */
@Module({ providers: [TypstRenderer], exports: [TypstRenderer] })
export class TypstModule {}
