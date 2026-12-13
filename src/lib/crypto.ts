import crypto from 'crypto';

export function generateDeliveryHash(payload: {
  invoiceId: string;
  amount: number;
  timestamp: string;
  gpsCoords: string;
  photoUrl: string;
  verifiedEmail: string;
}): string {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}
