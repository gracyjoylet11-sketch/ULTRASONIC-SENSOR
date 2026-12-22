const DEFAULT_CHANNEL_ID = '3626947';
const DETECTION_THRESHOLD_CM = 50;

interface SimpleRes {
  setHeader: (name: string, value: string) => unknown;
  status: (code: number) => SimpleRes;
  json: (body: unknown) => unknown;
}

function getSafeChannelId(): string {
  const configured = (process.env.THINGSPEAK_CHANNEL_ID || DEFAULT_CHANNEL_ID).trim();
  return /^\d+$/.test(configured) ? configured : DEFAULT_CHANNEL_ID;
}

export default function handler(_req: unknown, res: SimpleRes) {
  const channelId = getSafeChannelId();
  const hasReadKeyConfigured = (process.env.THINGSPEAK_READ_API_KEY || '').trim().length > 0;

  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200).json({
    status: 'ok',
    channelId,
    readEndpointTemplate: `https://api.thingspeak.com/channels/${channelId}/feeds.json?results=100`,
    hasReadKeyConfigured,
    detectionThresholdCm: DETECTION_THRESHOLD_CM,
    pollIntervalSeconds: 15,
    serverTime: new Date().toISOString(),
  });
}
