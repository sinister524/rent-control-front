import { describe, expect, it } from 'vitest';
import { adaptUrlForCurrentPort, generateQrSvg } from './qrcode';

describe('qrcode utility', () => {
  it('generates valid offline SVG QR code for a LAN URL', async () => {
    const svg = await generateQrSvg('http://192.168.1.42:8080');
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
    expect(svg).toContain('<path');
  });

  it('adapts LAN URL port to current frontend port when running via dev server', () => {
    expect(adaptUrlForCurrentPort('http://192.168.1.42:8080', '5173')).toBe('http://192.168.1.42:5173');
    expect(adaptUrlForCurrentPort('http://192.168.1.42:8080', '8080')).toBe('http://192.168.1.42:8080');
    expect(adaptUrlForCurrentPort('http://192.168.1.42:8080', '')).toBe('http://192.168.1.42:8080');
  });
});
