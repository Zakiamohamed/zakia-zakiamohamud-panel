import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FieldType, type PanelProps } from '@grafana/data';
import { Icon } from '@grafana/ui';
import { defaultOptions, type PanelOptions, type ThresholdState, type WsMetric, type WsPayload } from '../types';
type MetricView = {
  key: string;
  name: string;
  value: number;
  unit?: string;
  state: ThresholdState;
  delta?: number;
  history: number[];
};

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${(value / 1_000).toFixed(2)}K`;
  }
  return value.toFixed(2);
}

function formatValue(value: number, compact: boolean): string {
  if (Number.isNaN(value) || !Number.isFinite(value)) {
    return '-';
  }
  return compact ? formatCompact(value) : value.toFixed(2);
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yyyy = d.getFullYear();
  let hh = d.getHours();
  const min = String(d.getMinutes()).padStart(2, '0');
  const sec = String(d.getSeconds()).padStart(2, '0');
  const ampm = hh >= 12 ? 'PM' : 'AM';
  hh = hh % 12;
  if (hh === 0) {
    hh = 12;
  }
  return `${mm}/${dd}/${yyyy}, ${hh}:${min}:${sec} ${ampm}`;
}

function getState(v: number, opts: PanelOptions): ThresholdState {
  const { higherIsBetter, goodThreshold, warningThreshold } = opts;

  if (higherIsBetter) {
    if (v >= goodThreshold) {
      return 'good';
    }
    if (v >= warningThreshold) {
      return 'warn';
    }
    return 'bad';
  }

  // lower is better
  if (v <= goodThreshold) {
    return 'good';
  }
  if (v <= warningThreshold) {
    return 'warn';
  }
  return 'bad';
}

function stateLabel(s: ThresholdState): string {
  if (s === 'good') {
    return 'GOOD';
  }
  if (s === 'warn') {
    return 'WARN';
  }
  return 'BAD';
}

function stateColors(s: ThresholdState): { badgeBg: string; badgeFg: string; accent: string } {
  if (s === 'good') {
    return { badgeBg: 'rgba(34,197,94,0.18)', badgeFg: 'rgb(34,197,94)', accent: 'rgb(34,197,94)' };
  }
  if (s === 'warn') {
    return { badgeBg: 'rgba(234,179,8,0.18)', badgeFg: 'rgb(234,179,8)', accent: 'rgb(234,179,8)' };
  }
  return { badgeBg: 'rgba(239,68,68,0.18)', badgeFg: 'rgb(239,68,68)', accent: 'rgb(239,68,68)' };
}

function pickIcon(metricKey: string): string {
  const k = metricKey.toLowerCase();
  if (k.includes('cpu')) {
    return 'processor';
  }
  if (k.includes('mem')) {
    return 'memory';
  }
  if (k.includes('lat') || k.includes('time') || k.includes('delay')) {
    return 'clock-nine';
  }
  if (k.includes('err') || k.includes('fail')) {
    return 'exclamation-triangle';
  }
  return 'chart-line';
}

function safeParsePayload(s: string): WsPayload | null {
  try {
    const obj = JSON.parse(s) as WsPayload;

    if (!obj || typeof obj.ts !== 'number' || !Array.isArray(obj.metrics)) {
      return null;
    }

    const metrics: WsMetric[] = obj.metrics
      .filter((m: any) => m && typeof m.key === 'string' && typeof m.name === 'string' && typeof m.value === 'number')
      .map((m: any) => ({
        key: m.key,
        name: m.name,
        value: m.value,
        unit: typeof m.unit === 'string' ? m.unit : undefined,
      }));

    return { ts: obj.ts, metrics };
  } catch {
    return null;
  }
}

function readFromGrafana(data: any, maxToShow: number): WsPayload | null {
  if (!data || !Array.isArray(data.series) || data.series.length === 0) {
    return null;
  }

  const metrics: WsMetric[] = [];

  for (const series of data.series) {
    const name = String(series.name || 'Series');

    const numField = series.fields?.find((f: any) => f.type === FieldType.number);
    if (!numField) {
      continue;
    }

    const values = numField.values;
    const len = values?.length ?? 0;
    if (!len) {
      continue;
    }

    const last = values.get ? values.get(len - 1) : values[len - 1];
    const v = Number(last);
    if (!Number.isFinite(v)) {
      continue;
    }

    metrics.push({
      key: String(series.refId || name),
      name,
      value: v,
      unit: typeof numField.config?.unit === 'string' ? numField.config.unit : undefined,
    });

    if (metrics.length >= maxToShow) {
      break;
    }
  }

  if (metrics.length === 0) {
    return null;
  }

  return { ts: Date.now(), metrics };
}

export const SimplePanel: React.FC<PanelProps<PanelOptions>> = ({ options, data, width, height }) => {
  const o = useMemo<PanelOptions>(() => {
  return { ...defaultOptions, ...options };
}, [options]);

  const [lastUpdated, setLastUpdated] = useState<number>(Date.now());
  const [views, setViews] = useState<MetricView[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  const maxToShow = useMemo(() => {
    if (!o.maxMetrics || o.maxMetrics <= 0) {
      return Number.MAX_SAFE_INTEGER;
    }
    return o.maxMetrics;
  }, [o.maxMetrics]);

  const queryPayload = useMemo(() => {
    return readFromGrafana(data, maxToShow);
  }, [data, maxToShow]);

  const applyPayload = useMemo(() => {
    return (payload: WsPayload | null) => {
      if (!payload) {
        setViews([]);
        return;
      }

      setLastUpdated(payload.ts);

      setViews((prev) => {
        const prevMap = new Map<string, MetricView>();
        for (const v of prev) {
          prevMap.set(v.key, v);
        }

        const points = clamp(o.sparklinePoints, 5, 200);
        const next: MetricView[] = [];

        for (const m of payload.metrics.slice(0, maxToShow)) {
          const old = prevMap.get(m.key);

          const history = old ? [...old.history] : [];
          history.push(m.value);
          while (history.length > points) {
            history.shift();
          }

          next.push({
            key: m.key,
            name: m.name,
            value: m.value,
            unit: m.unit,
            state: getState(m.value, o),
            delta: old ? m.value - old.value : undefined,
            history,
          });
        }

        return next;
      });
    };
  }, [maxToShow, o]);

  // Always show query data when streaming is OFF
  useEffect(() => {
    if (!o.enableStreaming) {
      applyPayload(queryPayload);
    }
  }, [o.enableStreaming, queryPayload, applyPayload]);

  // WebSocket connection when streaming ON
  useEffect(() => {
    const cleanup = () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };

    if (!o.enableStreaming) {
      cleanup();
      return () => cleanup();
    }

    // streaming ON but no url -> fallback to query
    if (!o.websocketUrl) {
      cleanup();
      applyPayload(queryPayload);
      return () => cleanup();
    }

    const reconnectDelay = clamp(o.reconnectDelayMs, 250, 60000);

    const connect = () => {
      cleanup();

      let ws: WebSocket;
      try {
        ws = new WebSocket(o.websocketUrl);
      } catch {
        applyPayload(queryPayload);
        reconnectTimerRef.current = window.setTimeout(connect, reconnectDelay);
        return;
      }

      wsRef.current = ws;

      ws.onmessage = (ev) => {
        const payload = safeParsePayload(String(ev.data));
        if (payload) {
          applyPayload(payload);
        }
      };

      ws.onclose = () => {
        // fallback to query while reconnecting
        applyPayload(queryPayload);
        reconnectTimerRef.current = window.setTimeout(connect, reconnectDelay);
      };

      ws.onerror = () => {
        // fallback to query, then close
        applyPayload(queryPayload);
        try {
          ws.close();
        } catch {
          // ignore
        }
      };
    };

    connect();

    return () => cleanup();
  }, [o.enableStreaming, o.websocketUrl, o.reconnectDelayMs, applyPayload, queryPayload]);

  const primary = views[0];
  const state: ThresholdState = primary ? primary.state : 'warn';
  const sc = stateColors(state);

  const containerStyle: React.CSSProperties = {
    width,
    height,
    borderRadius: 10,
    padding: 16,
    boxSizing: 'border-box',
    backgroundImage: `linear-gradient(135deg, ${o.backgroundFrom}, ${o.backgroundTo})`,
    border: `1px solid ${o.cardBorder}`,
    overflow: 'hidden',
    position: 'relative',
  };

  const patternStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    background:
      'radial-gradient(circle at 20% 30%, rgba(255,255,255,0.06), transparent 40%), radial-gradient(circle at 70% 60%, rgba(255,255,255,0.05), transparent 42%)',
    pointerEvents: 'none',
  };

  const headerRow: React.CSSProperties = {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    position: 'relative',
    zIndex: 1,
  };

  const titleStyle: React.CSSProperties = {
    color: o.titleColor,
    fontSize: 22,
    fontWeight: 700,
    lineHeight: '26px',
    margin: 0,
  };

  const subtitleStyle: React.CSSProperties = {
    color: o.subtitleColor,
    fontSize: 13,
    fontWeight: 500,
    marginTop: 4,
  };

  const pillsRow: React.CSSProperties = {
    display: 'flex',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
  };

  const pill: React.CSSProperties = {
    color: 'rgba(255,255,255,0.85)',
    background: 'rgba(255,255,255,0.08)',
    border: '1px solid rgba(255,255,255,0.10)',
    padding: '6px 10px',
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 600,
    whiteSpace: 'nowrap',
  };

  const contentRow: React.CSSProperties = {
    marginTop: 18,
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    position: 'relative',
    zIndex: 1,
  };

  const cardStyle: React.CSSProperties = {
    width: 360,
    maxWidth: '65%',
    borderRadius: 12,
    padding: 14,
    background: o.cardBackground,
    border: `1px solid ${o.cardBorder}`,
    boxShadow: '0 10px 30px rgba(0,0,0,0.18)',
    backdropFilter: 'blur(6px)',
  };

  const smallLabel: React.CSSProperties = {
    color: o.labelColor,
    fontSize: 12,
    fontWeight: 650,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  };

  const bigValue: React.CSSProperties = {
    color: o.valueColor,
    fontSize: 44,
    fontWeight: 800,
    letterSpacing: -0.5,
    marginTop: 6,
    lineHeight: '46px',
  };

  const muted: React.CSSProperties = {
    color: o.mutedTextColor,
    fontSize: 12,
    fontWeight: 600,
    marginTop: 6,
  };

  const badge: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '4px 10px',
    borderRadius: 999,
    background: sc.badgeBg,
    border: `1px solid rgba(255,255,255,0.10)`,
    color: sc.badgeFg,
    fontSize: 12,
    fontWeight: 800,
  };

  const deltaRow: React.CSSProperties = {
    marginTop: 8,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  };

  const sparkStyle: React.CSSProperties = {
    height: 28,
    width: 120,
    display: 'flex',
    alignItems: 'flex-end',
    gap: 2,
  };

  const renderSparkline = (hist: number[]) => {
    if (!hist || hist.length < 2) {
      return null;
    }
    const min = Math.min(...hist);
    const max = Math.max(...hist);
    const range = max - min || 1;

    const bars = hist.slice(-clamp(o.sparklinePoints, 5, 200)).map((v, idx) => {
      const h = 6 + (22 * (v - min)) / range;
      return (
        <div
          key={idx}
          style={{
            width: 3,
            height: h,
            borderRadius: 2,
            background: sc.accent,
            opacity: 0.85,
          }}
        />
      );
    });

    return <div style={sparkStyle}>{bars}</div>;
  };

  const iconName = useMemo(() => {
    if (!o.enableIcons) {
      return '';
    }
    if (o.iconMode === 'custom') {
      return o.customIconName || 'chart-line';
    }
    if (primary) {
      return pickIcon(primary.key);
    }
    return 'chart-line';
  }, [o.enableIcons, o.iconMode, o.customIconName, primary]);

  const valueText = primary ? formatValue(primary.value, o.compactNumbers) : '--';
  const metricName = primary ? primary.name : 'Waiting for data...';
  const updatedText = formatTime(lastUpdated);
  const kpiCount = views.length;

  const deltaText = useMemo(() => {
    if (!primary || primary.delta === undefined) {
      return '';
    }
    const sign = primary.delta >= 0 ? '+' : '';
    return `${sign}${primary.delta.toFixed(3)}`;
  }, [primary]);

  return (
    <div style={containerStyle}>
      <div style={patternStyle} />

      <div style={headerRow}>
        <div>
          <div style={titleStyle}>{o.title}</div>
          <div style={subtitleStyle}>{o.subtitle}</div>
        </div>

        <div style={pillsRow}>
          {o.showLastUpdated ? <div style={pill}>Updated: {updatedText}</div> : null}
          <div style={pill}>{kpiCount} KPI</div>
        </div>
      </div>

      <div style={contentRow}>
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={smallLabel}>
              {o.enableIcons && iconName ? <Icon name={iconName as any} size="sm" /> : null}
              {metricName}
            </div>
            <span style={badge}>{stateLabel(state)}</span>
          </div>

          <div style={bigValue}>
            {valueText}
            {primary?.unit ? <span style={{ fontSize: 16, marginLeft: 6, opacity: 0.9 }}>{primary.unit}</span> : null}
          </div>

          <div style={muted}>Last point: {updatedText}</div>

          {o.showDelta && primary ? (
            <div style={deltaRow}>
              <div style={{ color: o.labelColor, fontSize: 12, fontWeight: 700 }}>
                {primary.delta !== undefined ? (
                  <>
                    <span style={{ marginRight: 8 }}>{primary.delta >= 0 ? '↑' : '↓'}</span>
                    {deltaText}
                  </>
                ) : (
                  '—'
                )}
              </div>
              {renderSparkline(primary.history)}
            </div>
          ) : null}
        </div>

        <div style={{ flex: 1 }} />
      </div>
    </div>
  );
};
