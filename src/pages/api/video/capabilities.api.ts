import type { NextApiRequest, NextApiResponse } from 'next';
import { hasFfmpeg, getFfmpegInstallInfo } from '../../../../server/ffmpegWrapper.mjs';

export interface VideoCapabilitiesResponse {
  hasFfmpeg: boolean;
  formats: ('mp4' | 'webm')[];
  platform?: string;
  installCommand?: string;
}

export default async function handler(_req: NextApiRequest, res: NextApiResponse<VideoCapabilitiesResponse>) {
  const ffmpeg = await hasFfmpeg();
  const installInfo = getFfmpegInstallInfo();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    hasFfmpeg: ffmpeg,
    formats: ffmpeg ? ['mp4', 'webm'] : ['webm'],
    platform: process.platform,
    installCommand: installInfo.label,
  });
}
