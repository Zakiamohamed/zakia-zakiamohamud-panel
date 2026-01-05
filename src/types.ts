export type ThresholdState = 'good' | 'warn' | 'bad';

export type WsMetric = {
  key: string;
  name: string;
  value: number;
  unit?: string;
};

export type WsPayload = {
  ts: number;
  metrics: WsMetric[];
};

export type PanelOptions = {
  // Text
  title: string;
  subtitle: string;

  // Display
  maxMetrics: number; // 0 = all
  showDelta: boolean;
  showLastUpdated: boolean;
  compactNumbers: boolean;
  sparklinePoints: number;

  // Streaming
  enableStreaming: boolean;
  websocketUrl: string;
  reconnectDelayMs: number;

  // Icons
  enableIcons: boolean;
  iconMode: 'auto' | 'custom';
  customIconName: string;

  // Thresholds
  higherIsBetter: boolean;
  goodThreshold: number;
  warningThreshold: number;
  badThreshold: number;

  // Colors (clickable pickers)
  backgroundFrom: string;
  backgroundTo: string;
  cardBackground: string;
  cardBorder: string;

  titleColor: string;
  subtitleColor: string;
  labelColor: string;
  valueColor: string;
  mutedTextColor: string;
};

export const defaultOptions: PanelOptions = {
  title: 'Zakia KPI Panel',
  subtitle: 'Advanced Web Programming',

  maxMetrics: 6,
  showDelta: true,
  showLastUpdated: true,
  compactNumbers: true,
  sparklinePoints: 30,

  enableStreaming: false,
  websocketUrl: 'ws://localhost:8081',
  reconnectDelayMs: 1500,

  enableIcons: true,
  iconMode: 'auto',
  customIconName: 'chart-line',

  higherIsBetter: true,
  goodThreshold: 80,
  warningThreshold: 50,
  badThreshold: 20,

  backgroundFrom: 'rgba(99,102,241,0.18)',
  backgroundTo: 'rgba(168,85,247,0.12)',
  cardBackground: 'rgba(17,24,39,0.25)',
  cardBorder: 'rgba(255,255,255,0.10)',

  titleColor: '#ffffff',
  subtitleColor: 'rgba(255,255,255,0.75)',
  labelColor: 'rgba(255,255,255,0.85)',
  valueColor: '#ffffff',
  mutedTextColor: 'rgba(255,255,255,0.65)',
};
