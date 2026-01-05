import { PanelPlugin } from '@grafana/data';
import { SimplePanel } from './components/SimplePanel';
import { defaultOptions, type PanelOptions } from './types';

export const plugin = new PanelPlugin<PanelOptions>(SimplePanel).setPanelOptions((builder) => {
  return builder
    .addTextInput({
      path: 'title',
      name: 'Title',
      defaultValue: defaultOptions.title,
    })
    .addTextInput({
      path: 'subtitle',
      name: 'Subtitle',
      defaultValue: defaultOptions.subtitle,
    })
    .addNumberInput({
      path: 'maxMetrics',
      name: 'Max metrics to show (0 = all)',
      defaultValue: defaultOptions.maxMetrics,
      settings: { min: 0 },
    })
    .addBooleanSwitch({
      path: 'showDelta',
      name: 'Show delta / trend',
      defaultValue: defaultOptions.showDelta,
    })
    .addBooleanSwitch({
      path: 'showLastUpdated',
      name: 'Show last updated time',
      defaultValue: defaultOptions.showLastUpdated,
    })
    .addNumberInput({
      path: 'sparklinePoints',
      name: 'Sparkline points',
      defaultValue: defaultOptions.sparklinePoints,
      settings: { min: 5, max: 200 },
    })
    .addBooleanSwitch({
      path: 'compactNumbers',
      name: 'Compact numbers (K/M/B)',
      defaultValue: defaultOptions.compactNumbers,
    })

    // Streaming
    .addBooleanSwitch({
      path: 'enableStreaming',
      name: 'Enable streaming (WebSocket)',
      defaultValue: defaultOptions.enableStreaming,
    })
    .addTextInput({
      path: 'websocketUrl',
      name: 'WebSocket URL',
      defaultValue: defaultOptions.websocketUrl,
      settings: { placeholder: 'ws://localhost:8081' },
    })
    .addNumberInput({
      path: 'reconnectDelayMs',
      name: 'Reconnect delay (ms)',
      defaultValue: defaultOptions.reconnectDelayMs,
      settings: { min: 250, max: 60000 },
    })

    // Thresholds
    .addRadio({
      path: 'higherIsBetter',
      name: 'Threshold direction',
      defaultValue: defaultOptions.higherIsBetter,
      settings: {
        options: [
          { label: 'Higher is better', value: true },
          { label: 'Lower is better', value: false },
        ],
      },
    })
    .addNumberInput({
      path: 'goodThreshold',
      name: 'Good threshold',
      defaultValue: defaultOptions.goodThreshold,
    })
    .addNumberInput({
      path: 'warningThreshold',
      name: 'Warning threshold',
      defaultValue: defaultOptions.warningThreshold,
    })
    .addNumberInput({
      path: 'badThreshold',
      name: 'Bad threshold',
      defaultValue: defaultOptions.badThreshold,
    })

    // Icons
    .addBooleanSwitch({
      path: 'enableIcons',
      name: 'Enable icons',
      defaultValue: defaultOptions.enableIcons,
    })
    .addRadio({
      path: 'iconMode',
      name: 'Icon mode',
      defaultValue: defaultOptions.iconMode,
      settings: {
        options: [
          { label: 'Auto (based on metric name)', value: 'auto' },
          { label: 'Custom', value: 'custom' },
        ],
      },
    })
    .addTextInput({
      path: 'customIconName',
      name: 'Custom icon name',
      defaultValue: defaultOptions.customIconName,
      settings: { placeholder: 'chart-line' },
      showIf: (cfg) => cfg.iconMode === 'custom',
    })

    // ✅ CLICKABLE COLORS (Color Pickers)
    .addColorPicker({
      path: 'backgroundFrom',
      name: 'Background gradient (from)',
      defaultValue: defaultOptions.backgroundFrom,
    })
    .addColorPicker({
      path: 'backgroundTo',
      name: 'Background gradient (to)',
      defaultValue: defaultOptions.backgroundTo,
    })
    .addColorPicker({
      path: 'cardBackground',
      name: 'Card background',
      defaultValue: defaultOptions.cardBackground,
    })
    .addColorPicker({
      path: 'cardBorder',
      name: 'Card border',
      defaultValue: defaultOptions.cardBorder,
    })
    .addColorPicker({
      path: 'titleColor',
      name: 'Title color',
      defaultValue: defaultOptions.titleColor,
    })
    .addColorPicker({
      path: 'subtitleColor',
      name: 'Subtitle color',
      defaultValue: defaultOptions.subtitleColor,
    })
    .addColorPicker({
      path: 'labelColor',
      name: 'Label color',
      defaultValue: defaultOptions.labelColor,
    })
    .addColorPicker({
      path: 'valueColor',
      name: 'Value color',
      defaultValue: defaultOptions.valueColor,
    })
    .addColorPicker({
      path: 'mutedTextColor',
      name: 'Muted text color',
      defaultValue: defaultOptions.mutedTextColor,
    });
});
