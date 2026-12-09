/** Metrics published by the canvas (`grove:graphmetrics`). */
export interface GraphMetricsDetail {
  nodesCount: number;
  linksCount: number;
  isPhysicsFrozen: boolean;
  fitDistance: number;
}

/** Camera distance published by the canvas (`grove:cameradistance`). */
export interface CameraDistanceDetail {
  distance: number;
}

/** Zoom commands sent to the canvas (`grove:camerazoom`). */
export interface CameraZoomDetail {
  type: 'fit' | 'preset' | 'scrub' | 'step';
  value?: number;
}

/** Options accepted by screenshot capture triggers (`S` shortcut). */
export interface ScreenshotOptions {
  highRes?: boolean;
  copyToClipboard?: boolean;
}
