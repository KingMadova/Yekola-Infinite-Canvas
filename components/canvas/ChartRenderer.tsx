'use client';

import type { CanvasElement, ThemeMode } from '@/types/canvas';
import { resolveStrokeColor } from '@/lib/geometry';
import { validateChartRows } from '@/lib/structuredData';
import { THEME_TOKENS } from '@/types/canvas';

type ChartRendererProps = {
  element: CanvasElement;
  theme: ThemeMode;
};

const CHART_PALETTES = {
  vivid: ['#4DABF7', '#CC5DE8', '#51CF66', '#FF922B', '#FCC419', '#F06595'],
  ocean: ['#0B7285', '#15AABF', '#74C0FC', '#364FC7', '#5C7CFA', '#99E9F2'],
  earth: ['#2B8A3E', '#82C91E', '#D9480F', '#E67700', '#A61E4D', '#8D6E63'],
  mono: ['#343A40', '#495057', '#868E96', '#ADB5BD', '#CED4DA', '#212529'],
} as const;

function polarPoint(cx: number, cy: number, radius: number, angle: number) {
  return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
}

function slicePath(cx: number, cy: number, outer: number, inner: number, start: number, end: number) {
  const firstOuter = polarPoint(cx, cy, outer, start);
  const lastOuter = polarPoint(cx, cy, outer, end);
  const largeArc = end - start > Math.PI ? 1 : 0;
  if (inner <= 0) {
    return `M ${cx} ${cy} L ${firstOuter.x} ${firstOuter.y} A ${outer} ${outer} 0 ${largeArc} 1 ${lastOuter.x} ${lastOuter.y} Z`;
  }
  const lastInner = polarPoint(cx, cy, inner, end);
  const firstInner = polarPoint(cx, cy, inner, start);
  return [
    `M ${firstOuter.x} ${firstOuter.y}`,
    `A ${outer} ${outer} 0 ${largeArc} 1 ${lastOuter.x} ${lastOuter.y}`,
    `L ${lastInner.x} ${lastInner.y}`,
    `A ${inner} ${inner} 0 ${largeArc} 0 ${firstInner.x} ${firstInner.y}`,
    'Z',
  ].join(' ');
}

export function ChartRenderer({ element, theme }: ChartRendererProps) {
  const kind = element.chartKind ?? 'bar';
  const isXY = kind === 'scatter' || kind === 'quadrant';
  const dataLines = (element.text || '').replace(/\r/g, '').split('\n');
  if (dataLines.length > 1 && dataLines[dataLines.length - 1] === '') dataLines.pop();
  const rows = dataLines.map((line) => line.split('\t'));
  const errors = validateChartRows(rows, kind);
  const data = rows.map((row) => ({
    label: row[0] ?? '',
    value: Number(row[1]),
    seriesValues: row.slice(1).map(Number),
    x: Number(row[0]),
    y: Number(row[1]),
  }));
  const stroke = resolveStrokeColor(element.strokeColor, theme);
  const palette = CHART_PALETTES[element.chartPalette ?? 'vivid'];
  const canvasBackground = THEME_TOKENS[theme].canvasBg;
  const fontSize = Math.max(8, Math.min(12, element.fontSize - 2));
  const plot = {
    x: 42,
    y: 20,
    width: Math.max(40, element.width - 58),
    height: Math.max(40, element.height - 58),
  };
  const maxValue = Math.max(1, ...data.map((item) => item.value));
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const cx = element.width / 2;
  const cy = element.height / 2 - (kind === 'pie' || kind === 'donut' ? 0 : 5);
  const radius = Math.max(18, Math.min(element.width, element.height) * (kind === 'radar' ? 0.31 : 0.34));

  if (errors.length > 0) {
    return (
      <g data-element-id={element.id} data-element-type="chart" transform={`translate(${element.x}, ${element.y}) rotate(${(element.angle * 180) / Math.PI}, ${element.width / 2}, ${element.height / 2})`} opacity={element.opacity ?? 1}>
        <rect width={element.width} height={element.height} rx={8} fill={canvasBackground} fillOpacity={0.72} stroke={stroke} strokeDasharray="5 4" />
        <text x={element.width / 2} y={element.height / 2 - 7} textAnchor="middle" dominantBaseline="middle" fontFamily={element.fontFamily} fontSize={Math.max(10, element.fontSize - 1)} fill={stroke}>
          Données à corriger
        </text>
        <text x={element.width / 2} y={element.height / 2 + 12} textAnchor="middle" dominantBaseline="middle" fontFamily={element.fontFamily} fontSize={9} fill={stroke} opacity={0.7}>
          Double-clique pour modifier
        </text>
      </g>
    );
  }

  const transform = `translate(${element.x}, ${element.y}) rotate(${(element.angle * 180) / Math.PI}, ${element.width / 2}, ${element.height / 2})`;

  const seriesCount = Math.max(1, ...rows.map((row) => row.length - 1));
  const multiSeries = seriesCount > 1 && (kind === 'bar' || kind === 'line' || kind === 'area');
  const seriesColor = (index: number) => element.chartSeriesColors?.[index] || palette[index % palette.length];
  if (multiSeries) {
    const maxSeriesValue = Math.max(1, ...data.flatMap((item) => item.seriesValues));
    const categorySlot = plot.width / Math.max(1, data.length);
    const legendY = element.height - 7;
    return (
      <g data-element-id={element.id} data-element-type="chart" transform={transform} opacity={element.opacity ?? 1}>
        {[0, 1, 2, 3, 4].map((step) => {
          const y = plot.y + (plot.height * step) / 4;
          return <g key={step}>
            <line x1={plot.x} y1={y} x2={plot.x + plot.width} y2={y} stroke={stroke} strokeOpacity={0.17} strokeDasharray="3 4" />
            <text x={plot.x - 6} y={y} textAnchor="end" dominantBaseline="middle" fontSize={8} fill={stroke} opacity={0.7}>{Math.round(maxSeriesValue * (1 - step / 4))}</text>
          </g>;
        })}
        {kind === 'bar' ? data.map((item, categoryIndex) => item.seriesValues.map((value, seriesIndex) => {
          const groupWidth = categorySlot * 0.78;
          const barWidth = groupWidth / seriesCount;
          const height = (value / maxSeriesValue) * plot.height;
          return <rect key={`${categoryIndex}-${seriesIndex}`} x={plot.x + categoryIndex * categorySlot + (categorySlot - groupWidth) / 2 + seriesIndex * barWidth} y={plot.y + plot.height - height} width={Math.max(2, barWidth - 2)} height={height} rx={2} fill={seriesColor(seriesIndex)} />;
        })) : data.map((item, categoryIndex) => {
          const points = item.seriesValues.map((value, seriesIndex) => ({
            x: plot.x + (data.length <= 1 ? plot.width / 2 : (plot.width * categoryIndex) / (data.length - 1)),
            y: plot.y + plot.height - (value / maxSeriesValue) * plot.height,
            color: seriesColor(seriesIndex),
          }));
          return <g key={categoryIndex}>
            {kind === 'area' && points.length > 1 && <path d={`M ${points[0].x} ${plot.y + plot.height} L ${points.map((point) => `${point.x} ${point.y}`).join(' L ')} L ${points[points.length - 1].x} ${plot.y + plot.height} Z`} fill={seriesColor(categoryIndex)} fillOpacity={0.12} />}
          </g>;
        })}
        {Array.from({ length: seriesCount }, (_, seriesIndex) => {
          const points = data.map((item, categoryIndex) => ({
            x: plot.x + (data.length <= 1 ? plot.width / 2 : (plot.width * categoryIndex) / (data.length - 1)),
            y: plot.y + plot.height - ((item.seriesValues[seriesIndex] ?? 0) / maxSeriesValue) * plot.height,
          }));
          return <g key={seriesIndex}>
            {kind !== 'bar' && <polyline points={points.map((point) => `${point.x},${point.y}`).join(' ')} fill="none" stroke={seriesColor(seriesIndex)} strokeWidth={Math.max(2, element.strokeWidth)} strokeLinecap="round" strokeLinejoin="round" />}
            {kind !== 'bar' && points.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r={3} fill={seriesColor(seriesIndex)} />)}
          </g>;
        })}
        {data.map((item, index) => <text key={index} x={plot.x + (index + 0.5) * categorySlot} y={plot.y + plot.height + 14} textAnchor="middle" fontFamily={element.fontFamily} fontSize={fontSize} fill={stroke}>{item.label.slice(0, 10)}</text>)}
        {!!element.chartXAxisLabel && <text x={plot.x + plot.width / 2} y={element.height - (element.chartShowLegend === false ? 5 : 22)} textAnchor="middle" fontSize={fontSize} fill={stroke}>{element.chartXAxisLabel}</text>}
        {!!element.chartYAxisLabel && <text x={9} y={plot.y + plot.height / 2} textAnchor="middle" fontSize={fontSize} fill={stroke} transform={`rotate(-90 9 ${plot.y + plot.height / 2})`}>{element.chartYAxisLabel}</text>}
        {element.chartShowLegend !== false && Array.from({ length: seriesCount }, (_, index) => {
          const x = plot.x + (index % 3) * (plot.width / Math.min(3, seriesCount));
          const y = legendY - Math.floor(index / 3) * 12;
          return <g key={index}>
            <rect x={x} y={y - 7} width={7} height={7} rx={1} fill={seriesColor(index)} />
            <text x={x + 10} y={y} fontSize={8} fill={stroke}>{(element.chartSeriesNames?.[index] || `Série ${index + 1}`).slice(0, 18)}</text>
          </g>;
        })}
      </g>
    );
  }

  if (kind === 'pie' || kind === 'donut') {
    const innerRadius = kind === 'donut' ? radius * 0.56 : 0;
    return (
      <g data-element-id={element.id} data-element-type="chart" transform={transform} opacity={element.opacity ?? 1}>
        {data.map((item, index) => {
          const previousTotal = data
            .slice(0, index)
            .reduce((sum, slice) => sum + slice.value, 0);
          const cumulativeTotal = previousTotal + item.value;
          const start = (previousTotal / Math.max(1, total)) * Math.PI * 2 - Math.PI / 2;
          const end = (cumulativeTotal / Math.max(1, total)) * Math.PI * 2 - Math.PI / 2;
          const path = total > 0 ? slicePath(cx, cy, radius, innerRadius, start, end) : '';
          const mid = (start + end) / 2;
          const labelPoint = polarPoint(cx, cy, kind === 'donut' ? radius * 0.78 : radius * 0.67, mid);
          return (
            <g key={`${item.label}-${index}`}>
              {item.value >= total && total > 0
                ? <circle cx={cx} cy={cy} r={radius} fill={palette[index % palette.length]} stroke={canvasBackground} strokeWidth={2} />
                : <path d={path} fill={palette[index % palette.length]} stroke={canvasBackground} strokeWidth={2} />}
              {data.length <= 6 && (
                <text x={labelPoint.x} y={labelPoint.y} textAnchor="middle" dominantBaseline="middle" fontFamily={element.fontFamily} fontSize={fontSize} fill="#FFFFFF" fontWeight="bold">
                  {item.label.slice(0, 9)}
                </text>
              )}
            </g>
          );
        })}
        {kind === 'donut' && (
          <>
            <circle cx={cx} cy={cy} r={innerRadius - 1} fill={canvasBackground} />
            <text x={cx} y={cy - 3} textAnchor="middle" dominantBaseline="middle" fontFamily={element.fontFamily} fontSize={Math.max(11, fontSize + 2)} fontWeight="bold" fill={stroke}>{total.toLocaleString()}</text>
            <text x={cx} y={cy + 12} textAnchor="middle" dominantBaseline="middle" fontFamily={element.fontFamily} fontSize={8} fill={stroke} opacity={0.7}>Total</text>
          </>
        )}
      </g>
    );
  }

  if (kind === 'radar') {
    const radarRadius = radius;
    const pointFor = (index: number, value: number) => polarPoint(
      cx,
      cy,
      (value / maxValue) * radarRadius,
      -Math.PI / 2 + (index * Math.PI * 2) / Math.max(3, data.length)
    );
    const polygonPoints = (level: number) => data.map((_, index) => {
      const point = polarPoint(cx, cy, radarRadius * level, -Math.PI / 2 + (index * Math.PI * 2) / Math.max(3, data.length));
      return `${point.x},${point.y}`;
    }).join(' ');
    return (
      <g data-element-id={element.id} data-element-type="chart" transform={transform} opacity={element.opacity ?? 1}>
        {[0.25, 0.5, 0.75, 1].map((level) => <polygon key={level} points={polygonPoints(level)} fill="none" stroke={stroke} strokeOpacity={0.2} strokeDasharray="3 3" />)}
        {data.map((item, index) => {
          const edge = polarPoint(cx, cy, radarRadius, -Math.PI / 2 + (index * Math.PI * 2) / Math.max(3, data.length));
          const point = pointFor(index, item.value);
          const label = polarPoint(cx, cy, radarRadius + 13, -Math.PI / 2 + (index * Math.PI * 2) / Math.max(3, data.length));
          return (
            <g key={`${item.label}-${index}`}>
              <line x1={cx} y1={cy} x2={edge.x} y2={edge.y} stroke={stroke} strokeOpacity={0.2} />
              <text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="middle" fontFamily={element.fontFamily} fontSize={fontSize} fill={stroke}>{item.label.slice(0, 10)}</text>
              <circle cx={point.x} cy={point.y} r={3} fill={palette[index % palette.length]} />
            </g>
          );
        })}
        <polygon points={data.map((item, index) => { const point = pointFor(index, item.value); return `${point.x},${point.y}`; }).join(' ')} fill={palette[0]} fillOpacity={0.2} stroke={palette[0]} strokeWidth={Math.max(2, element.strokeWidth)} />
      </g>
    );
  }

  if (isXY) {
    const minX = Math.min(0, ...data.map((item) => item.x));
    const maxX = Math.max(1, ...data.map((item) => item.x));
    const minY = Math.min(0, ...data.map((item) => item.y));
    const maxY = Math.max(1, ...data.map((item) => item.y));
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    const toX = (value: number) => plot.x + ((value - minX) / spanX) * plot.width;
    const toY = (value: number) => plot.y + plot.height - ((value - minY) / spanY) * plot.height;
    const zeroX = toX(Math.max(minX, Math.min(maxX, 0)));
    const zeroY = toY(Math.max(minY, Math.min(maxY, 0)));
    return (
      <g data-element-id={element.id} data-element-type="chart" transform={transform} opacity={element.opacity ?? 1}>
        {kind === 'quadrant' && (
          <>
            <rect x={plot.x} y={plot.y} width={plot.width / 2} height={plot.height / 2} fill="#4DABF7" fillOpacity={0.08} />
            <rect x={plot.x + plot.width / 2} y={plot.y} width={plot.width / 2} height={plot.height / 2} fill="#51CF66" fillOpacity={0.08} />
            <rect x={plot.x} y={plot.y + plot.height / 2} width={plot.width / 2} height={plot.height / 2} fill="#FF922B" fillOpacity={0.08} />
            <rect x={plot.x + plot.width / 2} y={plot.y + plot.height / 2} width={plot.width / 2} height={plot.height / 2} fill="#CC5DE8" fillOpacity={0.08} />
          </>
        )}
        {[0, 1, 2, 3, 4].map((step) => (
          <g key={step}>
            <line x1={plot.x + (plot.width * step) / 4} y1={plot.y} x2={plot.x + (plot.width * step) / 4} y2={plot.y + plot.height} stroke={stroke} strokeOpacity={0.15} strokeDasharray="3 4" />
            <line x1={plot.x} y1={plot.y + (plot.height * step) / 4} x2={plot.x + plot.width} y2={plot.y + (plot.height * step) / 4} stroke={stroke} strokeOpacity={0.15} strokeDasharray="3 4" />
          </g>
        ))}
        {kind === 'quadrant' && (
          <>
            <line x1={plot.x + plot.width / 2} y1={plot.y} x2={plot.x + plot.width / 2} y2={plot.y + plot.height} stroke={stroke} strokeWidth={1.5} />
            <line x1={plot.x} y1={plot.y + plot.height / 2} x2={plot.x + plot.width} y2={plot.y + plot.height / 2} stroke={stroke} strokeWidth={1.5} />
          </>
        )}
        {kind === 'scatter' && (
          <>
            <line x1={zeroX} y1={plot.y} x2={zeroX} y2={plot.y + plot.height} stroke={stroke} strokeWidth={1.2} />
            <line x1={plot.x} y1={zeroY} x2={plot.x + plot.width} y2={zeroY} stroke={stroke} strokeWidth={1.2} />
          </>
        )}
        {data.map((item, index) => (
          <circle key={index} cx={toX(item.x)} cy={toY(item.y)} r={5} fill={palette[index % palette.length]} stroke={canvasBackground} strokeWidth={1.5}>
            <title>{`X: ${item.x}, Y: ${item.y}`}</title>
          </circle>
        ))}
        <text x={plot.x + plot.width / 2} y={element.height - 8} textAnchor="middle" fontFamily={element.fontFamily} fontSize={fontSize} fill={stroke} opacity={0.75}>X</text>
        <text x={8} y={plot.y + plot.height / 2} textAnchor="middle" fontFamily={element.fontFamily} fontSize={fontSize} fill={stroke} opacity={0.75} transform={`rotate(-90 8 ${plot.y + plot.height / 2})`}>Y</text>
      </g>
    );
  }

  const points = data.map((item, index) => {
    const x = plot.x + (data.length <= 1 ? plot.width / 2 : (plot.width * index) / (data.length - 1));
    const y = plot.y + plot.height - (item.value / maxValue) * plot.height;
    return { ...item, px: x, py: y };
  });
  const areaPath = points.length > 0
    ? `M ${points[0].px} ${plot.y + plot.height} L ${points.map((point) => `${point.px} ${point.py}`).join(' L ')} L ${points[points.length - 1].px} ${plot.y + plot.height} Z`
    : '';

  return (
    <g data-element-id={element.id} data-element-type="chart" transform={transform} opacity={element.opacity ?? 1}>
      {[0, 1, 2, 3, 4].map((step) => {
        const y = plot.y + (plot.height * step) / 4;
        return (
          <g key={step}>
            <line x1={plot.x} y1={y} x2={plot.x + plot.width} y2={y} stroke={stroke} strokeOpacity={0.17} strokeDasharray="3 4" />
            <text x={plot.x - 6} y={y} textAnchor="end" dominantBaseline="middle" fontSize={8} fill={stroke} opacity={0.7}>{Math.round(maxValue * (1 - step / 4))}</text>
          </g>
        );
      })}
      {kind === 'area' && <path d={areaPath} fill={palette[0]} fillOpacity={0.22} stroke="none" />}
      {kind === 'line' || kind === 'area' ? (
        <>
          <polyline points={points.map((point) => `${point.px},${point.py}`).join(' ')} fill="none" stroke={palette[0]} strokeWidth={Math.max(2, element.strokeWidth)} strokeLinecap="round" strokeLinejoin="round" />
          {points.map((point, index) => <circle key={index} cx={point.px} cy={point.py} r={3.5} fill={palette[0]} stroke={canvasBackground} strokeWidth={1.5} />)}
        </>
      ) : (
        points.map((point, index) => {
          const slotWidth = plot.width / Math.max(1, data.length);
          const barWidth = Math.max(4, slotWidth * 0.62);
          const barHeight = (point.value / maxValue) * plot.height;
          return <rect key={index} x={plot.x + index * slotWidth + (slotWidth - barWidth) / 2} y={plot.y + plot.height - barHeight} width={barWidth} height={barHeight} rx={3} fill={palette[index % palette.length]} />;
        })
      )}
      {points.map((point, index) => (
        <text key={index} x={plot.x + (index + 0.5) * (plot.width / Math.max(1, points.length))} y={plot.y + plot.height + 18} textAnchor="middle" fontFamily={element.fontFamily} fontSize={fontSize} fill={stroke}>
          {point.label.slice(0, 10)}
        </text>
      ))}
    </g>
  );
}
