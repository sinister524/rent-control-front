import QRCode from 'qrcode';

export async function generateQrSvg(text: string): Promise<string> {
  return QRCode.toString(text, {
    type: 'svg',
    margin: 2,
    width: 220,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

export function adaptUrlForCurrentPort(rawUrl: string, currentPort: string): string {
  if (!currentPort) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    parsed.port = currentPort;
    return parsed.origin;
  } catch {
    return rawUrl;
  }
}
