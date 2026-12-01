'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import {
  computeFitViewport,
  getConnectorMidpoint,
  getElementBounds,
  resolveFillColor,
  resolveStrokeColor,
} from '@/lib/geometry';
import { CanvasIconSvg } from '@/lib/iconRegistry';
import { generateElementPaths } from '@/lib/roughRenderer';
import { CanvasElement, THEME_TOKENS, ThemeMode } from '@/lib/types';
import { getSafeEmbedUrl, parseInlineMarkdown } from '@/lib/richText';

interface PresentationModeProps {
  open: boolean;
  title: string;
  elements: CanvasElement[];
  theme: ThemeMode;
  onClose: () => void;
}

export default function PresentationMode({
  open,
  title,
  elements,
  theme,
  onClose,
}: PresentationModeProps) {
  const [slideIndex, setSlideIndex] = useState(0);

  const focusableShapes = useMemo(
    () => elements.filter((e) => e.type !== 'connector' && e.type !== 'freehand'),
    [elements]
  );

  // Slide 0 = Full overview, Slides 1..N = Each shape focused
  const totalSlides = 1 + focusableShapes.length;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setSlideIndex((i) => Math.min(totalSlides - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSlideIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open, totalSlides]);

  const elementsMap = useMemo(
    () => new Map(elements.map((e) => [e.id, e])),
    [elements]
  );

  const viewport = useMemo(() => {
    if (typeof window === 'undefined') {
      return { panX: 0, panY: 0, zoom: 1 };
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (slideIndex === 0 || !focusableShapes[slideIndex - 1]) {
      return computeFitViewport(elements, w, h, 80);
    }
    const target = focusableShapes[slideIndex - 1];
    const b = getElementBounds(target);
    return computeFitViewport(
      [{ ...target, x: b.x - 100, y: b.y - 70, width: b.width + 200, height: b.height + 140 }],
      w,
      h,
      90
    );
  }, [elements, focusableShapes, slideIndex]);

  if (!open) return null;

  const tokens = THEME_TOKENS[theme];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mode Présentation"
      className="fixed inset-0 z-50 flex flex-col"
      style={{ backgroundColor: tokens.canvasBg }}
    >
      <svg className="w-full h-full">
        <defs>
          <filter id="koboyo-present-shadow" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow
              dx="0"
              dy="1"
              stdDeviation="2"
              floodColor="#000000"
              floodOpacity={theme === 'light' ? '0.09' : '0.32'}
            />
          </filter>
        </defs>
        <g
          style={{ transition: 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          transform={`translate(${viewport.panX}, ${viewport.panY}) scale(${viewport.zoom})`}
        >
          {elements.map((el) => {
            const stroke = resolveStrokeColor(el.strokeColor, theme);
            if (el.type === 'connector') {
              const { paths, polyline } = generateElementPaths(el, theme, elementsMap);
              const mid = polyline ? getConnectorMidpoint(polyline) : { x: el.x, y: el.y };
              const connLines = (el.text || '').split('\n').filter((l) => l.length > 0);
              const boxW =
                connLines.reduce((m, l) => Math.max(m, l.length * el.fontSize * 0.58), 24) + 16;
              const boxH = connLines.length * el.fontSize * 1.25 + 8;

              return (
                <g key={el.id} opacity={el.opacity ?? 1}>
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
                  {connLines.length > 0 && (
                    <g transform={`translate(${mid.x}, ${mid.y})`}>
                      <rect
                        x={-boxW / 2}
                        y={-boxH / 2}
                        width={boxW}
                        height={boxH}
                        rx={6}
                        fill={tokens.canvasBg}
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
                        {connLines.map((line, i) => (
                          <tspan
                            key={i}
                            x={0}
                            dy={i === 0 ? `${-((connLines.length - 1) * 0.6)}em` : '1.2em'}
                          >
                            {parseInlineMarkdown(line).map((run, runIndex) => (
                              <tspan
                                key={runIndex}
                                fontWeight={run.bold || el.bold ? 'bold' : undefined}
                                fontStyle={run.italic || el.italic ? 'italic' : undefined}
                                textDecoration={[
                                  el.underline || run.underline ? 'underline' : null,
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
            }
            if (el.type === 'freehand') {
              const { paths } = generateElementPaths(el, theme, elementsMap);
              return (
                <g key={el.id} transform={`translate(${el.x}, ${el.y})`} opacity={el.opacity ?? 1}>
                  {paths.map((p, idx) => (
                    <path
                      key={idx}
                      d={p.d}
                      stroke={p.stroke}
                      strokeWidth={p.strokeWidth}
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                </g>
              );
            }

            const cx = el.width / 2;
            const cy = el.height / 2;
            const deg = ((el.angle || 0) * 180) / Math.PI;
            const transform = `translate(${el.x}, ${el.y}) rotate(${deg}, ${cx}, ${cy})`;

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
                <g key={el.id} transform={transform} opacity={el.opacity ?? 1}>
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
                          >
                            {parseInlineMarkdown(cellText).map((run, runIndex) => (
                              <tspan
                                key={runIndex}
                                fontWeight={run.bold || rowIndex === 0 || el.bold ? 'bold' : undefined}
                                fontStyle={run.italic || el.italic ? 'italic' : undefined}
                                textDecoration={[
                                  el.underline || run.underline ? 'underline' : null,
                                  el.strikethrough || run.strikethrough ? 'line-through' : null,
                                ].filter(Boolean).join(' ') || undefined}
                              >
                                {run.text || ' '}
                              </tspan>
                            ))}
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
                <g key={el.id} transform={transform} opacity={el.opacity ?? 1}>
                  {hasInvalidData ? (
                    <text x={el.width / 2} y={el.height / 2} textAnchor="middle" dominantBaseline="middle" fontFamily={el.fontFamily} fontSize={Math.max(10, el.fontSize - 1)} fill={stroke}>
                      Données invalides — corriger dans l’éditeur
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
                <g key={el.id} transform={transform} opacity={el.opacity ?? 1}>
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
                <g key={el.id} transform={transform} opacity={el.opacity ?? 1}>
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
                        style={{ width: '100%', height: '100%', overflow: 'hidden', pointerEvents: 'auto' }}
                      >
                        <iframe
                          src={safeEmbedUrl}
                          title="Page web intégrée"
                          sandbox="allow-scripts allow-forms"
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          style={{ width: '100%', height: '100%', border: 0, pointerEvents: 'auto' }}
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
                <g key={el.id} transform={transform} opacity={el.opacity ?? 1}>
                  {el.imageDataUrl && (
                    <image href={el.imageDataUrl} width={el.width} height={el.height} preserveAspectRatio="none" />
                  )}
                </g>
              );
            }

            if (el.type === 'icon') {
              const iconSize = Math.min(el.width, el.height) * 0.72;
              return (
                <g key={el.id} transform={transform} opacity={el.opacity ?? 1}>
                  <g transform={`translate(${(el.width - iconSize) / 2}, ${(el.height - iconSize) / 2})`}>
                    <CanvasIconSvg name={el.iconName} size={iconSize} color={stroke} />
                  </g>
                </g>
              );
            }

            const { paths } = el.type === 'text' ? { paths: [] } : generateElementPaths(el, theme, elementsMap);
            const lines = (el.text || '').split('\n');
            const textAlign = el.textAlign ?? (el.type === 'text' ? 'left' : 'center');
            const verticalAlign = el.verticalAlign ?? 'middle';
            const textPadding = el.textPadding ?? 8;
            const lineHeight = el.fontSize * (el.lineHeight ?? 1.25);
            const totalTextH = lines.length * lineHeight;
            const startY =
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

            return (
              <g
                key={el.id}
                transform={transform}
                opacity={el.opacity ?? 1}
                filter={el.type !== 'text' ? 'url(#koboyo-present-shadow)' : undefined}
              >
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
                {el.text && (
                  <text
                    x={textX}
                    y={startY}
                    textAnchor={textAnchor}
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
                    {lines.map((line, idx) => (
                      <tspan key={idx} x={textX} y={startY + idx * lineHeight}>
                        {parseInlineMarkdown(line).map((run, runIndex) => (
                          <tspan
                            key={runIndex}
                            fontWeight={run.bold || el.bold ? 'bold' : undefined}
                            fontStyle={run.italic || el.italic ? 'italic' : undefined}
                            textDecoration={[
                              el.underline || run.underline ? 'underline' : null,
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
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Presentation HUD */}
      <div className="koboyo-toolbar fixed top-4 left-4 px-3.5 py-2 flex items-center gap-3">
        <span className="text-sm font-semibold">{title}</span>
        <span className="text-xs opacity-60 tabular-nums">
          {slideIndex === 0 ? 'Vue globale' : `Étape ${slideIndex} / ${focusableShapes.length}`}
        </span>
      </div>

      <div className="koboyo-toolbar fixed bottom-5 left-1/2 -translate-x-1/2 p-1.5 flex items-center gap-1">
        <button
          type="button"
          aria-label="Diapositive précédente"
          disabled={slideIndex === 0}
          onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
          className="koboyo-btn w-9 h-9 flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.08] disabled:opacity-35"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          aria-label="Vue globale"
          onClick={() => setSlideIndex(0)}
          className="koboyo-btn px-3 h-9 text-xs font-medium flex items-center gap-1.5 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span className="tabular-nums">
            {slideIndex + 1} / {totalSlides}
          </span>
        </button>

        <button
          type="button"
          aria-label="Diapositive suivante"
          disabled={slideIndex >= totalSlides - 1}
          onClick={() => setSlideIndex((i) => Math.min(totalSlides - 1, i + 1))}
          className="koboyo-btn w-9 h-9 flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.08] disabled:opacity-35"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-black/10 dark:bg-white/10 mx-1" />

        <button
          type="button"
          aria-label="Quitter le mode présentation"
          onClick={onClose}
          className="koboyo-btn px-3 h-9 text-xs font-medium flex items-center gap-1.5 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
        >
          <X className="w-4 h-4" />
          <span>Quitter</span>
        </button>
      </div>
    </div>
  );
}
