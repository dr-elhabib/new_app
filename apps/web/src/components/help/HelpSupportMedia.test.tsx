import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { classifySupportUrl, HelpSupportMedia } from './HelpSupportMedia';

describe('classifySupportUrl', () => {
  it('detects image URLs', () => {
    expect(classifySupportUrl('https://example.com/guide.png?v=1')).toEqual({
      type: 'image',
      src: 'https://example.com/guide.png?v=1',
    });
  });

  it('detects direct video URLs', () => {
    expect(classifySupportUrl('/videos/demo.mp4')).toEqual({
      type: 'video',
      src: '/videos/demo.mp4',
    });
  });

  it('converts YouTube links to privacy-enhanced embed URLs', () => {
    expect(classifySupportUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({
      type: 'embed',
      src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    });
    expect(classifySupportUrl('https://youtu.be/dQw4w9WgXcQ')).toEqual({
      type: 'embed',
      src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    });
  });

  it('treats PDF and other URLs as external-tab links', () => {
    expect(classifySupportUrl('https://example.com/manual.pdf')).toEqual({
      type: 'link',
      href: 'https://example.com/manual.pdf',
    });
  });
});

describe('HelpSupportMedia', () => {
  it('renders image inline', () => {
    render(<HelpSupportMedia url="https://example.com/pic.jpg" title="صورة توضيحية" />);
    const img = screen.getByRole('img', { name: 'صورة توضيحية' });
    expect(img).toHaveAttribute('src', 'https://example.com/pic.jpg');
  });

  it('renders YouTube embed iframe inline', () => {
    render(<HelpSupportMedia url="https://youtu.be/dQw4w9WgXcQ" title="فيديو شرح" />);
    const iframe = screen.getByTitle('فيديو شرح');
    expect(iframe).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  });

  it('opens PDF links in a new tab', () => {
    render(<HelpSupportMedia url="https://example.com/guide.pdf" title="دليل" />);
    const link = screen.getByRole('link', { name: /فتح الملف/ });
    expect(link).toHaveAttribute('href', 'https://example.com/guide.pdf');
    expect(link).toHaveAttribute('target', '_blank');
  });
});
