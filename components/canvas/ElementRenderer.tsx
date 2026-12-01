'use client';

import React, { useMemo } from 'react';
import { getElementDefinition } from '@/lib/elementRegistry';
import { getConnectorMidpoint, resolveFillColor, resolveStrokeColor } from '@/lib/geometry';
import { CanvasIconSvg } from '@/lib/iconRegistry';
import { generateElementPaths } from '@/lib/roughRenderer';
import { CanvasElement, ThemeMode } from '@/lib/types';
import { getSafeEmbedUrl, parseInlineMarkdown } from '@/lib/richText';

const EMPTY_ELEMENTS_MAP = new Map<string, CanvasElement>();

interface CanvasElementItemProps {
  element: CanvasElement;
  theme: ThemeMode;
  isEditing: boolean;
  isSelected: boolean;
}

export const CanvasElementItem = React.memo(function CanvasElementItem({
  element: el,
  theme,
  isEditing,
  isSelected,
}: CanvasElementItemProps) {
  const stroke = resolveStrokeColor(el.strokeColor, theme);

  const roughResult = useMemo(() => {
    const def = getElementDefinition(el.type);
    if (el.type === 'text' || el.type === 'image' || el.type === 'icon' || el.type === 'table' || el.type === 'chart' || el.type === 'embed') {
      return { paths: [] };
    }
    return def
      ? def.generatePaths(el, theme, EMPTY_ELEMENTS_MAP)
      : generateElementPaths(el, theme, EMPTY_ELEMENTS_MAP);
  }, [el, theme]);

  if (el.type === 'freehand') {
    return (
      <g
        data-element-id={el.id}
        data-element-type={el.type}
        transform={`translate(${el.x}, ${el.y})`}
        opacity={el.opacity ?? 1}
      >
        {roughResult.paths.map((p, idx) => (
          <path
            key={idx}
            d={p.d}
            stroke={p.stroke}
            strokeWidth={p.strokeWidth}
            fill="none"
            strokeDasharray={p.strokeDasharray}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </g>
    );
  }

  const cx = el.width / 2;
  const cy = el.height / 2;
  const rotateDeg = ((el.angle || 0) * 180) / Math.PI;
  const transform = `translate(${el.x}, ${el.y}) rotate(${rotateDeg}, ${cx}, ${cy})`;

  if (el.type === 'table') {
    const rows = (el.text || '').split('\n').map((line) => line.split('\t'));
    const columnCount = Math.max(1, ...rows.map((row) => row.length));
    const rowCount = Math.max(1, rows.length);
    const cellWidth = el.width / columnCount;
    const cellHeight = el.height / rowCount;
    const headerFill = resolveFillColor(el.fillColor, el.fillStyle, theme) ?? 'none';
    const tableStyle = el.tableStyle ?? 'grid';
    const dashArray =
      el.strokeStyle === 'dashed'
        ? `${el.strokeWidth * 4} ${el.strokeWidth * 2}`
        : el.strokeStyle === 'dotted'
        ? `${el.strokeWidth} ${el.strokeWidth * 2}`
        : undefined;

    return (
      <g
        data-element-id={el.id}
        data-element-type={el.type}
        transform={transform}
        opacity={el.opacity ?? 1}
      >
        {rows.map((row, rowIndex) =>
          Array.from({ length: columnCount }, (_, columnIndex) => {
            const cellText = row[columnIndex] ?? '';
            const x = columnIndex * cellWidth;
            const y = rowIndex * cellHeight;
            return (
              <g key={`${rowIndex}-${columnIndex}`}>
                <rect
                  x={x}
                  y={y}
                  width={cellWidth}
                  height={cellHeight}
                  fill={rowIndex === 0 ? (tableStyle === 'bold' ? stroke : headerFill) : tableStyle === 'striped' && rowIndex % 2 === 0 ? '#4DABF7' : 'none'}
                  fillOpacity={tableStyle === 'striped' && rowIndex > 0 ? 0.12 : 1}
                  stroke={tableStyle === 'minimal' ? 'none' : stroke}
                  strokeWidth={el.strokeWidth}
                  strokeDasharray={tableStyle === 'minimal' ? undefined : dashArray}
                />
                {tableStyle === 'minimal' && (
                  <line x1={x} y1={y + cellHeight} x2={x + cellWidth} y2={y + cellHeight} stroke={stroke} strokeWidth={Math.max(0.75, el.strokeWidth * 0.7)} opacity={0.45} />
                )}
                <text
                  x={x + 8}
                  y={y + cellHeight / 2}
                  dominantBaseline="middle"
                  textAnchor="start"
                  fill={tableStyle === 'bold' && rowIndex === 0 ? '#FFFFFF' : stroke}
                  fontFamily={el.fontFamily}
                  fontSize={Math.max(8, Math.min(el.fontSize, cellHeight * 0.58))}
                  fontWeight={rowIndex === 0 || el.bold ? 'bold' : undefined}
                  fontStyle={el.italic ? 'italic' : undefined}
                >
                  {parseInlineMarkdown(cellText).map((run, runIndex) => {
                    const span = (
                      <tspan
                        key={runIndex}
                        fontWeight={run.bold || rowIndex === 0 || el.bold ? 'bold' : undefined}
                        fontStyle={run.italic || el.italic ? 'italic' : undefined}
                        textDecoration={[
                          el.underline || run.underline || run.href ? 'underline' : null,
                          el.strikethrough || run.strikethrough ? 'line-through' : null,
                        ].filter(Boolean).join(' ') || undefined}
                        fontFamily={run.code ? 'JetBrains Mono' : undefined}
                      >
                        {run.text || ' '}
                      </tspan>
                    );
                    return run.href ? (
                      <a
                        key={runIndex}
                        href={run.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ cursor: 'pointer' }}
                        onPointerDown={(event) => event.stopPropagation()}
                      >
                        {span}
                      </a>
                    ) : span;
                  })}
                </text>
              </g>
            );
          })
        )}
      </g>
    );
  }

  if (el.type === 'chart') {
    const rawData = (el.text || '')
      .split('\n')
      .map((line) => {
        const columns = line.split('\t');
        const [label = '', rawValue = ''] = columns;
        return { label, rawValue, value: Number(rawValue), columnCount: columns.length };
      });
    const hasInvalidData = rawData.some((item) =>
      item.columnCount !== 2 || !item.label.trim() || !item.rawValue.trim() || !Number.isFinite(item.value) || item.value < 0
    );
    const data = rawData.map(({ label, value }) => ({ label, value }));
    const plot = { x: 34, y: 20, width: Math.max(40, el.width - 48), height: Math.max(40, el.height - 58) };
    const maxValue = Math.max(1, ...data.map((item) => item.value));
    const total = data.reduce((sum, item) => sum + item.value, 0);
    const palettes = {
      vivid: ['#4DABF7', '#CC5DE8', '#51CF66', '#FF922B', '#FCC419', '#F06595'],
      ocean: ['#0B7285', '#15AABF', '#74C0FC', '#364FC7', '#5C7CFA', '#99E9F2'],
      earth: ['#2B8A3E', '#82C91E', '#D9480F', '#E67700', '#A61E4D', '#8D6E63'],
      mono: ['#343A40', '#495057', '#868E96', '#ADB5BD', '#CED4DA', '#212529'],
    };
    const palette = palettes[el.chartPalette ?? 'vivid'];
    const cx = el.width / 2;
    const cy = el.height / 2 - 8;
    const radius = Math.max(20, Math.min(el.width, el.height) * 0.34);

    return (
      <g
        data-element-id={el.id}
        data-element-type={el.type}
        transform={transform}
        opacity={el.opacity ?? 1}
      >
        {hasInvalidData ? (
          <text x={el.width / 2} y={el.height / 2} textAnchor="middle" dominantBaseline="middle" fontFamily={el.fontFamily} fontSize={Math.max(10, el.fontSize - 1)} fill={stroke}>
            Données invalides — double-clique pour corriger
          </text>
        ) : el.chartKind === 'pie' ? (
          <>
            {data.map((item, index) => {
              const previous = data.slice(0, index).reduce((sum, entry) => sum + entry.value, 0);
              const startAngle = (previous / Math.max(1, total)) * Math.PI * 2 - Math.PI / 2;
              const endAngle = ((previous + item.value) / Math.max(1, total)) * Math.PI * 2 - Math.PI / 2;
              const startX = cx + Math.cos(startAngle) * radius;
              const startY = cy + Math.sin(startAngle) * radius;
              const endX = cx + Math.cos(endAngle) * radius;
              const endY = cy + Math.sin(endAngle) * radius;
              const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
              const path = total > 0
                ? `M ${cx} ${cy} L ${startX} ${startY} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY} Z`
                : '';
              return (
                <g key={item.label + index}>
                  {item.value >= total && total > 0 ? (
                    <circle cx={cx} cy={cy} r={radius} fill={palette[index % palette.length]} stroke={stroke} strokeWidth={1} />
                  ) : (
                    <path d={path} fill={palette[index % palette.length]} stroke={stroke} strokeWidth={1} />
                  )}
                  <text
                    x={cx + Math.cos((startAngle + endAngle) / 2) * radius * 0.68}
                    y={cy + Math.sin((startAngle + endAngle) / 2) * radius * 0.68}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={Math.max(9, el.fontSize - 2)}
                    fill="#FFFFFF"
                  >
                    {item.label}
                  </text>
                </g>
              );
            })}
          </>
        ) : (
          <>
            {[0, 1, 2, 3].map((line) => {
              const y = plot.y + (plot.height * line) / 3;
              return <line key={line} x1={plot.x} y1={y} x2={plot.x + plot.width} y2={y} stroke={stroke} opacity={0.18} strokeDasharray="3 4" />;
            })}
            {[0, 1, 2, 3].map((tick) => (
              <text key={`tick-${tick}`} x={plot.x - 6} y={plot.y + (plot.height * tick) / 3} textAnchor="end" dominantBaseline="middle" fontSize={8} fill={stroke} opacity={0.7}>
                {Math.round(maxValue * (1 - tick / 3))}
              </text>
            ))}
            {el.chartKind === 'line' ? (
              <>
                <polyline
                  points={data.map((item, index) => {
                    const x = plot.x + (data.length <= 1 ? plot.width / 2 : (plot.width * index) / (data.length - 1));
                    const y = plot.y + plot.height - (item.value / maxValue) * plot.height;
                    return `${x},${y}`;
                  }).join(' ')}
                  fill="none"
                  stroke={palette[0]}
                  strokeWidth={Math.max(2, el.strokeWidth)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {data.map((item, index) => {
                  const x = plot.x + (data.length <= 1 ? plot.width / 2 : (plot.width * index) / (data.length - 1));
                  const y = plot.y + plot.height - (item.value / maxValue) * plot.height;
                  return <circle key={item.label + index} cx={x} cy={y} r={4} fill={palette[index % palette.length]} stroke={stroke} />;
                })}
              </>
            ) : (
              data.map((item, index) => {
                const slotWidth = plot.width / Math.max(1, data.length);
                const barWidth = Math.max(4, slotWidth * 0.62);
                const barHeight = (item.value / maxValue) * plot.height;
                const x = plot.x + index * slotWidth + (slotWidth - barWidth) / 2;
                const y = plot.y + plot.height - barHeight;
                return <rect key={item.label + index} x={x} y={y} width={barWidth} height={barHeight} rx={3} fill={palette[index % palette.length]} />;
              })
            )}
            {data.map((item, index) => {
              const slotWidth = plot.width / Math.max(1, data.length);
              return (
                <text
                  key={item.label + index}
                  x={plot.x + index * slotWidth + slotWidth / 2}
                  y={plot.y + plot.height + 18}
                  textAnchor="middle"
                  fontFamily={el.fontFamily}
                  fontSize={Math.max(8, Math.min(11, el.fontSize - 2))}
                  fill={stroke}
                >
                  {item.label.slice(0, 10)}
                </text>
              );
            })}
          </>
        )}
      </g>
    );
  }

  if (el.type === 'comment') {
    const resolved = el.commentResolved === true;
    const accent = resolved ? '#94A3B8' : '#F59E0B';
    const lines = (el.text || 'Nouveau commentaire').split('\n').slice(0, 5);
    return (
      <g
        data-element-id={el.id}
        data-element-type={el.type}
        transform={transform}
        opacity={el.opacity ?? 1}
      >
        <rect
          width={el.width}
          height={el.height}
          rx={12}
          fill={resolved ? '#F1F5F9' : el.fillColor === 'none' ? '#FFFBEB' : el.fillColor}
          stroke={resolved ? '#CBD5E1' : stroke}
          strokeWidth={el.strokeWidth}
        />
        <rect width={5} height={el.height} rx={2.5} fill={accent} />
        <circle cx={22} cy={22} r={9} fill={accent} />
        {resolved ? (
          <path d="M18 22 L21 25 L26 19" fill="none" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M18 19 H26 M18 23 H24 M18 27 H22" fill="none" stroke="#FFFFFF" strokeWidth={1.5} strokeLinecap="round" />
        )}
        <text x={38} y={26} fontSize={10} fontWeight="700" letterSpacing={1} fill="#64748B">
          {resolved ? 'RÉSOLU' : 'COMMENTAIRE'}
        </text>
        <text x={16} y={52} fontSize={Math.max(12, el.fontSize)} fill="#1F2937">
          {lines.map((line, index) => (
            <tspan key={index} x={16} dy={index === 0 ? 0 : Math.max(16, el.fontSize * 1.25)}>
              {line}
            </tspan>
          ))}
        </text>
      </g>
    );
  }

  if (el.type === 'embed') {
    const safeEmbedUrl = getSafeEmbedUrl(el.embedUrl);
    const embedFill = resolveFillColor(el.fillColor, el.fillStyle, theme) ?? (theme === 'dark' ? '#202124' : '#FFFFFF');
    return (
      <g
        data-element-id={el.id}
        data-element-type={el.type}
        transform={transform}
        opacity={el.opacity ?? 1}
      >
        <rect
          x={0}
          y={0}
          width={el.width}
          height={el.height}
          rx={6}
          fill={embedFill}
          stroke={stroke}
          strokeWidth={el.strokeWidth}
        />
        {safeEmbedUrl ? (
          <foreignObject x={2} y={2} width={Math.max(0, el.width - 4)} height={Math.max(0, el.height - 4)}>
            <div
              style={{ width: '100%', height: '100%', overflow: 'hidden', pointerEvents: isSelected ? 'auto' : 'none' }}
            >
              <iframe
                src={safeEmbedUrl}
                title="Page web intégrée"
                sandbox="allow-scripts allow-forms"
                referrerPolicy="no-referrer"
                loading="lazy"
                style={{ width: '100%', height: '100%', border: 0, pointerEvents: isSelected ? 'auto' : 'none' }}
              />
            </div>
          </foreignObject>
        ) : (
          <text
            x={el.width / 2}
            y={el.height / 2}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={stroke}
            fontFamily={el.fontFamily}
            fontSize={Math.max(11, el.fontSize)}
          >
            Ajoute une URL dans la barre de propriétés
          </text>
        )}
      </g>
    );
  }

  if (el.type === 'image') {
    return (
      <g data-element-id={el.id} data-element-type={el.type} transform={transform} opacity={el.opacity ?? 1}>
        {el.imageDataUrl && (
          <image
            href={el.imageDataUrl}
            x={0}
            y={0}
            width={el.width}
            height={el.height}
            preserveAspectRatio="none"
          />
        )}
      </g>
    );
  }

  if (el.type === 'icon') {
    const iconSize = Math.min(el.width, el.height) * 0.72;
    return (
      <g
        data-element-id={el.id}
        data-element-type={el.type}
        transform={transform}
        opacity={el.opacity ?? 1}
        filter="url(#koboyo-shape-shadow)"
      >
        <g
          transform={`translate(${(el.width - iconSize) / 2}, ${
            (el.height - iconSize) / 2 - (el.text ? 8 : 0)
          })`}
        >
          <CanvasIconSvg
            name={el.iconName}
            provider={el.iconProvider ?? 'lucide'}
            size={iconSize}
            color={stroke}
            strokeWidth={Math.max(1.5, el.strokeWidth * 0.85)}
          />
        </g>
        {!isEditing && el.text && (
          <text
            x={el.width / 2}
            y={el.height - 6}
            textAnchor="middle"
            fill={stroke}
            fontFamily={el.fontFamily}
            fontSize={Math.max(12, el.fontSize - 2)}
          >
            {el.text}
          </text>
        )}
      </g>
    );
  }

  const textLines = (el.text || '').split('\n');
  const textAlign = el.textAlign ?? (el.type === 'text' ? 'left' : 'center');
  const verticalAlign = el.verticalAlign ?? 'middle';
  const textPadding = el.textPadding ?? 8;
  const lineHeight = el.fontSize * (el.lineHeight ?? 1.25);
  const totalTextH = textLines.length * lineHeight;
  const textStartY =
    verticalAlign === 'top'
      ? textPadding + el.fontSize * 0.85
      : verticalAlign === 'bottom'
      ? el.height - textPadding - totalTextH + el.fontSize * 0.85
      : el.height / 2 - totalTextH / 2 + el.fontSize * 0.85;
  const textCenterX =
    el.type === 'queue'
      ? (el.width - Math.min(18, el.width * 0.14)) / 2
      : el.width / 2;
  const textX =
    textAlign === 'left'
      ? textPadding
      : textAlign === 'right'
      ? el.width - textPadding
      : textCenterX;
  const textAnchor = textAlign === 'left' ? 'start' : textAlign === 'right' ? 'end' : 'middle';
  const baseDecorations = [
    el.underline ? 'underline' : null,
    el.strikethrough ? 'line-through' : null,
  ].filter(Boolean).join(' ') || undefined;

  return (
    <g
      data-element-id={el.id}
      data-element-type={el.type}
      transform={transform}
      opacity={el.opacity ?? 1}
      filter={el.type !== 'text' ? 'url(#koboyo-shape-shadow)' : undefined}
    >
      {roughResult.paths.map((p, idx) => (
        <path
          key={idx}
          d={p.d}
          stroke={p.stroke}
          strokeWidth={p.strokeWidth}
          fill={p.fill}
          strokeDasharray={p.strokeDasharray}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {!isEditing && el.text && (
        <text
          x={textX}
          y={textStartY}
          textAnchor={textAnchor}
          fill={stroke}
          fontFamily={el.fontFamily}
          fontSize={el.fontSize}
          fontWeight={el.bold ? 'bold' : undefined}
          fontStyle={el.italic ? 'italic' : undefined}
          textDecoration={baseDecorations}
          letterSpacing={el.letterSpacing ?? 0}
          style={{ userSelect: 'none' }}
        >
          {textLines.map((line, i) => (
            <tspan key={i} x={textX} y={textStartY + i * lineHeight}>
              {parseInlineMarkdown(line).map((run, runIndex) => {
                const decorations = [
                  el.underline || run.underline || run.href ? 'underline' : null,
                  el.strikethrough || run.strikethrough ? 'line-through' : null,
                ].filter(Boolean).join(' ') || undefined;
                const span = (
                  <tspan
                    key={runIndex}
                    fontWeight={run.bold || el.bold ? 'bold' : undefined}
                    fontStyle={run.italic || el.italic ? 'italic' : undefined}
                    textDecoration={decorations}
                    fontFamily={run.code ? 'JetBrains Mono' : undefined}
                  >
                    {run.text || ' '}
                  </tspan>
                );
                return run.href ? (
                  <a
                    key={runIndex}
                    href={run.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ cursor: 'pointer' }}
                    onPointerDown={(event) => event.stopPropagation()}
                  >
                    {span}
                  </a>
                ) : span;
              })}
            </tspan>
          ))}
        </text>
      )}
    </g>
  );
});

interface ConnectorElementItemProps {
  element: CanvasElement;
  startTarget?: CanvasElement;
  endTarget?: CanvasElement;
  theme: ThemeMode;
  canvasBg: string;
  isEditing: boolean;
}

export const ConnectorElementItem = React.memo(function ConnectorElementItem({
  element: el,
  startTarget,
  endTarget,
  theme,
  canvasBg,
  isEditing,
}: ConnectorElementItemProps) {
  const stroke = resolveStrokeColor(el.strokeColor, theme);

  const { paths, polyline } = useMemo(() => {
    const localMap = new Map<string, CanvasElement>();
    if (startTarget) localMap.set(startTarget.id, startTarget);
    if (endTarget) localMap.set(endTarget.id, endTarget);
    return generateElementPaths(el, theme, localMap);
  }, [el, startTarget, endTarget, theme]);

  const mid = polyline ? getConnectorMidpoint(polyline) : { x: el.x, y: el.y };
  const lines = (el.text || '').split('\n').filter((l) => l.length > 0);
  const boxW = lines.reduce((m, l) => Math.max(m, l.length * el.fontSize * 0.58), 24) + 16;
  const boxH = lines.length * el.fontSize * 1.25 + 8;

  return (
    <g data-element-id={el.id} data-element-type={el.type} opacity={el.opacity ?? 1}>
      {paths.map((p, idx) => (
        <path
          key={idx}
          d={p.d}
          stroke={p.stroke}
          strokeWidth={p.strokeWidth}
          fill={p.fill}
          strokeDasharray={p.strokeDasharray}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {!isEditing && lines.length > 0 && (
        <g transform={`translate(${mid.x}, ${mid.y})`}>
          <rect
            x={-boxW / 2}
            y={-boxH / 2}
            width={boxW}
            height={boxH}
            rx={6}
            fill={canvasBg}
          />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fill={stroke}
            fontFamily={el.fontFamily}
            fontSize={el.fontSize}
            fontWeight={el.bold ? 'bold' : undefined}
            fontStyle={el.italic ? 'italic' : undefined}
            letterSpacing={el.letterSpacing ?? 0}
            textDecoration={[
              el.underline ? 'underline' : null,
              el.strikethrough ? 'line-through' : null,
            ].filter(Boolean).join(' ') || undefined}
          >
            {lines.map((line, i) => (
              <tspan
                key={i}
                x={0}
                dy={i === 0 ? `${-((lines.length - 1) * 0.6)}em` : '1.2em'}
              >
                {parseInlineMarkdown(line).map((run, runIndex) => (
                  <tspan
                    key={runIndex}
                    fontWeight={run.bold || el.bold ? 'bold' : undefined}
                    fontStyle={run.italic || el.italic ? 'italic' : undefined}
                    textDecoration={[
                      el.underline || run.underline || run.href ? 'underline' : null,
                      el.strikethrough || run.strikethrough ? 'line-through' : null,
                    ].filter(Boolean).join(' ') || undefined}
                    fontFamily={run.code ? 'JetBrains Mono' : undefined}
                  >
                    {run.text || ' '}
                  </tspan>
                ))}
              </tspan>
            ))}
          </text>
        </g>
      )}
    </g>
  );
});
