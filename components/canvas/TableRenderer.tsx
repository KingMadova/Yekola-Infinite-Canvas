'use client';

import type { CanvasElement, ThemeMode } from '@/types/canvas';
import { resolveFillColor, resolveStrokeColor } from '@/lib/geometry';
import { parseInlineMarkdown } from '@/lib/richText';

type TableRendererProps = {
  element: CanvasElement;
  theme: ThemeMode;
};

export function TableRenderer({ element, theme }: TableRendererProps) {
  const rows = (element.text || '').replace(/\\r/g, '').split('\\n');
  if (rows.length > 1 && rows[rows.length - 1] === '') rows.pop();
  const cells = rows.map((line) => line.split('\\t'));
  const columnCount = Math.max(1, ...cells.map((row) => row.length));
  const rowCount = Math.max(1, cells.length);
  const cellWidth = element.width / columnCount;
  const cellHeight = element.height / rowCount;
  const stroke = resolveStrokeColor(element.strokeColor, theme);
  const tableStyle = element.tableStyle ?? 'grid';
  const border = element.tableBorder ?? 'all';
  const density = element.tableDensity ?? 'comfortable';
  const align = element.tableCellAlign ?? 'left';
  const padding = density === 'compact' ? 5 : 9;
  const fontSize = Math.max(8, Math.min(element.fontSize, cellHeight * (density === 'compact' ? 0.66 : 0.54)));
  const headerFill = element.tableHeaderColor ??
    (tableStyle === 'bold' ? stroke : resolveFillColor(element.fillColor, element.fillStyle, theme) ?? 'none');
  const dashArray =
    element.strokeStyle === 'dashed'
      ? `${element.strokeWidth * 4} ${element.strokeWidth * 2}`
      : element.strokeStyle === 'dotted'
        ? `${element.strokeWidth} ${element.strokeWidth * 2}`
        : undefined;
  const textAnchor = align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle';

  return (
    <g
      data-element-id={element.id}
      data-element-type="table"
      transform={`translate(${element.x}, ${element.y}) rotate(${(element.angle * 180) / Math.PI}, ${element.width / 2}, ${element.height / 2})`}
      opacity={element.opacity ?? 1}
    >
      {cells.map((row, rowIndex) =>
        Array.from({ length: columnCount }, (_, columnIndex) => {
          const cellText = row[columnIndex] ?? '';
          const x = columnIndex * cellWidth;
          const y = rowIndex * cellHeight;
          const isHeader = rowIndex === 0;
          const isStriped = tableStyle === 'striped' && rowIndex > 0 && rowIndex % 2 === 0;
          const fill = isHeader
            ? headerFill
            : isStriped
              ? (theme === 'dark' ? '#4DABF7' : '#4DABF7')
              : 'none';
          const textX = align === 'left' ? x + padding : align === 'right' ? x + cellWidth - padding : x + cellWidth / 2;
          const textColor = tableStyle === 'bold' && isHeader ? '#FFFFFF' : stroke;
          return (
            <g key={`${rowIndex}-${columnIndex}`}>
              <rect
                x={x}
                y={y}
                width={cellWidth}
                height={cellHeight}
                fill={fill}
                fillOpacity={isStriped ? 0.12 : 1}
                stroke={border === 'all' && tableStyle !== 'minimal' ? stroke : 'none'}
                strokeWidth={element.strokeWidth}
                strokeDasharray={dashArray}
              />
              <text
                x={textX}
                y={y + cellHeight / 2}
                dominantBaseline="middle"
                textAnchor={textAnchor}
                fill={textColor}
                fontFamily={element.fontFamily}
                fontSize={fontSize}
                fontWeight={isHeader || element.bold ? 'bold' : undefined}
                fontStyle={element.italic ? 'italic' : undefined}
              >
                {parseInlineMarkdown(cellText).map((run, runIndex) => (
                  <tspan
                    key={runIndex}
                    fontWeight={run.bold || isHeader || element.bold ? 'bold' : undefined}
                    fontStyle={run.italic || element.italic ? 'italic' : undefined}
                    textDecoration={[
                      element.underline || run.underline ? 'underline' : null,
                      element.strikethrough || run.strikethrough ? 'line-through' : null,
                    ].filter(Boolean).join(' ') || undefined}
                    fontFamily={run.code ? 'JetBrains Mono' : undefined}
                  >
                    {run.text || ' '}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })
      )}
      {border !== 'none' && border !== 'all' && (
        <>
          {border === 'horizontal' && Array.from({ length: Math.max(0, rowCount - 1) }, (_, index) => (
            <line key={`h-${index}`} x1={0} y1={(index + 1) * cellHeight} x2={element.width} y2={(index + 1) * cellHeight} stroke={stroke} strokeWidth={Math.max(0.75, element.strokeWidth * 0.7)} strokeDasharray={dashArray} />
          ))}
          {border === 'vertical' && Array.from({ length: Math.max(0, columnCount - 1) }, (_, index) => (
            <line key={`v-${index}`} x1={(index + 1) * cellWidth} y1={0} x2={(index + 1) * cellWidth} y2={element.height} stroke={stroke} strokeWidth={Math.max(0.75, element.strokeWidth * 0.7)} strokeDasharray={dashArray} />
          ))}
        </>
      )}
      {tableStyle === 'minimal' && border !== 'horizontal' && (
        <line x1={0} y1={element.height} x2={element.width} y2={element.height} stroke={stroke} strokeWidth={Math.max(0.75, element.strokeWidth * 0.7)} opacity={0.45} />
      )}
    </g>
  );
}
