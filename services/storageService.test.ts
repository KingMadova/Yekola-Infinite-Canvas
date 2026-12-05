import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../database/db';
import {
  cleanupOrphanedAssets,
  createNewBoardRecord,
  deleteBoard,
  duplicateBoard,
  getBoard,
  getStorageErrorMessage,
  saveBoard,
  saveImageBlobAsset,
  validateAndMaterializeImportedJson,
  validateCanvasDocumentPayload,
} from './storageService';
import { CanvasElement, DEFAULT_STYLE } from '../types/canvas';

async function resetIndexedDb() {
  await db.transaction('rw', db.boards, db.assets, db.customIcons, async () => {
    await db.boards.clear();
    await db.assets.clear();
    await db.customIcons.clear();
  });
}

function makeImageElement(id: string, assetId: string): CanvasElement {
  return {
    id,
    type: 'image',
    x: 40,
    y: 40,
    width: 120,
    height: 90,
    angle: 0,
    seed: 123,
    strokeColor: DEFAULT_STYLE.strokeColor,
    fillColor: 'none',
    fillStyle: 'outline',
    strokeWidth: 2,
    strokeStyle: 'solid',
    fontFamily: DEFAULT_STYLE.fontFamily,
    fontSize: 16,
    text: '',
    assetId,
  };
}

test('duplicateBoard clones image blobs with independent assetIds and preserves source on delete', async () => {
  await resetIndexedDb();

  const source = createNewBoardRecord('Board Source', false);
  const blob = new Blob([new Uint8Array([137, 80, 78, 71, 1, 2, 3])], { type: 'image/png' });
  const { assetId } = await saveImageBlobAsset(source.id, blob);
  source.elements = [makeImageElement('img_1', assetId)];
  await saveBoard(source);

  const dup = await duplicateBoard(source.id);
  assert.ok(dup);
  assert.notEqual(dup.id, source.id);
  assert.equal(dup.title, 'Board Source (copie)');
  assert.equal(dup.elements.length, 1);

  const dupAssetId = dup.elements[0].assetId;
  assert.ok(dupAssetId);
  assert.notEqual(dupAssetId, assetId);

  const sourceAssets = await db.assets.where('boardId').equals(source.id).toArray();
  const dupAssets = await db.assets.where('boardId').equals(dup.id).toArray();
  assert.equal(sourceAssets.length, 1);
  assert.equal(dupAssets.length, 1);
  assert.equal(dupAssets[0].id, dupAssetId);
  assert.equal(dupAssets[0].blob.size, blob.size);

  // Deleting source board leaves duplicate board and its cloned asset intact
  await deleteBoard(source.id);
  assert.equal(await getBoard(source.id), undefined);
  assert.equal(await db.assets.get(assetId), undefined);

  const survivingDup = await getBoard(dup.id);
  const survivingDupAsset = await db.assets.get(dupAssetId);
  assert.ok(survivingDup);
  assert.ok(survivingDupAsset);
});

test('cleanupOrphanedAssets removes assets from deleted boards or unreferenced elements while keeping protected ids', async () => {
  await resetIndexedDb();

  const board = createNewBoardRecord('Active Board', false);
  const activeAsset = await saveImageBlobAsset(board.id, new Blob(['active'], { type: 'image/png' }));
  const undoDeletedAsset = await saveImageBlobAsset(board.id, new Blob(['undo'], { type: 'image/png' }));
  const unreferencedAsset = await saveImageBlobAsset(board.id, new Blob(['orphan'], { type: 'image/png' }));
  const missingBoardAsset = await saveImageBlobAsset('board_deleted', new Blob(['dead'], { type: 'image/png' }));

  board.elements = [makeImageElement('img_active', activeAsset.assetId)];
  await saveBoard(board);

  const removedCount = await cleanupOrphanedAssets(new Set([undoDeletedAsset.assetId]));
  assert.equal(removedCount, 2);

  assert.ok(await db.assets.get(activeAsset.assetId));
  assert.ok(await db.assets.get(undoDeletedAsset.assetId));
  assert.equal(await db.assets.get(unreferencedAsset.assetId), undefined);
  assert.equal(await db.assets.get(missingBoardAsset.assetId), undefined);
});

test('custom SVG icons persist in IndexedDB and remain embedded in duplicated boards', async () => {
  await resetIndexedDb();

  const iconRecord = {
    id: 'custom_icon_test',
    label: 'Étoile personnelle',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2L15 9H22L16 14L18 22L12 17L6 22L8 14L2 9H9Z"/></svg>',
    createdAt: Date.now(),
  };
  await db.customIcons.put(iconRecord);
  assert.deepEqual(await db.customIcons.get(iconRecord.id), iconRecord);

  const board = createNewBoardRecord('Board avec icône SVG', false);
  board.elements = [{
    ...DEFAULT_STYLE,
    id: 'custom-svg-element',
    type: 'icon',
    x: 20,
    y: 30,
    width: 96,
    height: 96,
    angle: 0,
    seed: 1234,
    text: 'Étoile personnelle',
    iconName: iconRecord.id,
    iconSvgMarkup: iconRecord.svg,
  }];
  await saveBoard(board);

  const duplicate = await duplicateBoard(board.id);
  assert.ok(duplicate);
  assert.equal(duplicate.elements[0].iconSvgMarkup, iconRecord.svg);

  // Removing the library entry must not break an icon already placed on a board.
  await db.customIcons.delete(iconRecord.id);
  const restored = await getBoard(duplicate.id);
  assert.equal(restored?.elements[0].iconSvgMarkup, iconRecord.svg);
});

test('duplicateBoard preserves editable table and chart data and visual metadata', async () => {
  await resetIndexedDb();

  const board = createNewBoardRecord('Structured objects', false);
  board.elements = [
    {
      ...DEFAULT_STYLE,
      angle: 0,
      seed: 4101,
      id: 'table-structured',
      type: 'table',
      x: 20,
      y: 30,
      width: 420,
      height: 220,
      text: 'Mois\\tRevenus\\nJanvier\\t120\\nFévrier\\t180',
      tableStyle: 'striped',
      tableCellAlign: 'center',
      tableDensity: 'compact',
      tableBorder: 'horizontal',
      tableHeaderColor: '#2563EB',
    },
    {
      ...DEFAULT_STYLE,
      angle: 0,
      seed: 4102,
      id: 'chart-structured',
      type: 'chart',
      x: 500,
      y: 30,
      width: 480,
      height: 300,
      text: 'Janvier\\t120\\nFévrier\\t180',
      chartKind: 'line',
      chartPalette: 'ocean',
      chartSeriesNames: ['Ventes'],
      chartSeriesColors: ['#2563EB'],
      chartXAxisLabel: 'Mois',
      chartYAxisLabel: 'Revenus',
      chartShowLegend: true,
    },
  ];
  await saveBoard(board);

  const duplicate = await duplicateBoard(board.id);
  assert.ok(duplicate);
  assert.notEqual(duplicate.id, board.id);
  assert.deepEqual(
    duplicate.elements.map(({ id: _id, ...element }) => element),
    board.elements.map(({ id: _id, ...element }) => element)
  );

  const restored = await getBoard(duplicate.id);
  assert.ok(restored);
  assert.equal(restored.elements[0].type, 'table');
  assert.equal(restored.elements[0].text, 'Mois\\tRevenus\\nJanvier\\t120\\nFévrier\\t180');
  assert.equal(restored.elements[0].tableStyle, 'striped');
  assert.equal(restored.elements[0].tableHeaderColor, '#2563EB');
  assert.equal(restored.elements[1].type, 'chart');
  assert.equal(restored.elements[1].chartKind, 'line');
  assert.equal(restored.elements[1].chartPalette, 'ocean');
  assert.deepEqual(restored.elements[1].chartSeriesNames, ['Ventes']);
  assert.deepEqual(restored.elements[1].chartSeriesColors, ['#2563EB']);
  assert.equal(restored.elements[1].chartXAxisLabel, 'Mois');
  assert.equal(restored.elements[1].chartYAxisLabel, 'Revenus');
  assert.equal(restored.elements[1].chartShowLegend, true);
});

test('validateCanvasDocumentPayload rejects malformed, non-finite, unknown types, and XSS SVG data URLs', () => {
  assert.equal(validateCanvasDocumentPayload('{bad json'), null);
  assert.equal(validateCanvasDocumentPayload(JSON.stringify({ title: 'No elements' })), null);
  assert.equal(
    validateCanvasDocumentPayload(
      JSON.stringify({
        elements: [{ id: '1', type: 'unknown_shape', x: 0, y: 0, width: 100, height: 50 }],
      })
    ),
    null
  );
  assert.equal(
    validateCanvasDocumentPayload(
      JSON.stringify({
        elements: [{ id: '1', type: 'rectangle', x: null, y: 0, width: 100, height: 50 }],
      })
    ),
    null
  );

  // Script-laden SVG data URL must be stripped safely
  const maliciousSvg =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  const withBadSvg = validateCanvasDocumentPayload(
    JSON.stringify({
      title: 'SVG Check',
      elements: [
        {
          id: 'img_bad',
          type: 'image',
          x: 10,
          y: 20,
          width: 100,
          height: 100,
          imageDataUrl: maliciousSvg,
        },
        {
          id: 'c_dangling',
          type: 'connector',
          x: 0,
          y: 0,
          width: 50,
          height: 50,
          startBindingId: 'non_existent',
          endBindingId: 'c_dangling',
        },
      ],
    })
  );

  assert.ok(withBadSvg);
  assert.equal(withBadSvg.elements[0].imageDataUrl, undefined);
  assert.equal(withBadSvg.elements[1].startBindingId, null);
  assert.equal(withBadSvg.elements[1].endBindingId, null);

  const withDiagramGroup = validateCanvasDocumentPayload(
    JSON.stringify({
      title: 'Diagram group metadata',
      elements: [
        {
          id: 'diagram-node',
          type: 'rectangle',
          x: 0,
          y: 0,
          width: 100,
          height: 60,
          diagramGroupId: 'diagram-panel-1',
        },
      ],
    })
  );
  assert.equal(withDiagramGroup?.elements[0].diagramGroupId, 'diagram-panel-1');

  const withRichText = validateCanvasDocumentPayload(
    JSON.stringify({
      title: 'Rich text and new shapes',
      elements: [
        {
          id: 'heart-node',
          type: 'heart',
          x: 0,
          y: 0,
          width: 120,
          height: 100,
          text: '**Important**',
          textAlign: 'right',
          verticalAlign: 'bottom',
          textPadding: 16,
          lineHeight: 1.5,
          letterSpacing: 0.5,
          bold: true,
          italic: true,
          underline: true,
          strikethrough: false,
          opacity: 0.7,
          linkUrl: 'https://example.com',
          groupId: 'group-1',
        },
        {
          id: 'table-1',
          type: 'table',
          x: 20,
          y: 30,
          width: 300,
          height: 180,
          text: 'Nom\tValeur\nA\t10',
          tableStyle: 'striped',
          tableCellAlign: 'center',
          tableDensity: 'compact',
          tableBorder: 'horizontal',
          tableHeaderColor: '#2563EB',
        },
        {
          id: 'multi-connector',
          type: 'connector',
          x: 0,
          y: 0,
          width: 100,
          height: 60,
          connectorStyle: 'multi',
          connectorPoints: [{ x: 40, y: 10 }, { x: 60, y: 50 }],
        },
        {
          id: 'embed-1',
          type: 'embed',
          x: 70,
          y: 80,
          width: 420,
          height: 260,
          embedUrl: 'https://example.com/embed',
        },
        {
          id: 'chart-1',
          type: 'chart',
          x: 50,
          y: 60,
          width: 320,
          height: 200,
          text: 'A\t10\nB\t20',
          chartKind: 'radar',
          chartPalette: 'ocean',
          chartSeriesNames: ['Revenus', 'Dépenses'],
          chartSeriesColors: ['#2563EB', '#DC2626'],
          chartXAxisLabel: 'Mois',
          chartYAxisLabel: 'Montant',
          chartShowLegend: false,
        },
        {
          id: 'youtube-embed',
          type: 'embed',
          x: 400,
          y: 80,
          width: 480,
          height: 300,
          embedUrl: 'https://www.youtube-nocookie.com/embed/AbCdEf12345',
          text: 'Vidéo de démonstration',
        },
        {
          id: 'comment-1',
          type: 'comment',
          x: 900,
          y: 80,
          width: 260,
          height: 140,
          text: 'À vérifier',
          commentResolved: true,
        },
      ],
    })
  );
  assert.equal(withRichText?.elements[0].type, 'heart');
  assert.equal(withRichText?.elements[0].textAlign, 'right');
  assert.equal(withRichText?.elements[0].verticalAlign, 'bottom');
  assert.equal(withRichText?.elements[0].textPadding, 16);
  assert.equal(withRichText?.elements[0].lineHeight, 1.5);
  assert.equal(withRichText?.elements[0].letterSpacing, 0.5);
  assert.equal(withRichText?.elements[0].bold, true);
  assert.equal(withRichText?.elements[0].linkUrl, 'https://example.com');
  assert.equal(withRichText?.elements[0].groupId, 'group-1');
  assert.equal(withRichText?.elements[1].type, 'table');
  assert.equal(withRichText?.elements[1].text, 'Nom\tValeur\nA\t10');
  assert.equal(withRichText?.elements[1].tableStyle, 'striped');
  assert.equal(withRichText?.elements[1].tableCellAlign, 'center');
  assert.equal(withRichText?.elements[1].tableDensity, 'compact');
  assert.equal(withRichText?.elements[1].tableBorder, 'horizontal');
  assert.equal(withRichText?.elements[1].tableHeaderColor, '#2563EB');
  assert.equal(withRichText?.elements.find((element) => element.id === 'chart-1')?.chartKind, 'radar');
  assert.equal(withRichText?.elements[2].connectorStyle, 'multi');
  assert.equal(withRichText?.elements[3].type, 'embed');
  assert.equal(withRichText?.elements[3].embedUrl, 'https://example.com/embed');
  assert.equal(withRichText?.elements[4].type, 'chart');
  assert.equal(withRichText?.elements[4].chartKind, 'radar');
  assert.equal(withRichText?.elements[4].chartPalette, 'ocean');
  assert.deepEqual(withRichText?.elements[4].chartSeriesNames, ['Revenus', 'Dépenses']);
  assert.deepEqual(withRichText?.elements[4].chartSeriesColors, ['#2563EB', '#DC2626']);
  assert.equal(withRichText?.elements[4].chartXAxisLabel, 'Mois');
  assert.equal(withRichText?.elements[4].chartYAxisLabel, 'Montant');
  assert.equal(withRichText?.elements[4].chartShowLegend, false);
  assert.equal(withRichText?.elements[4].text, 'A\t10\nB\t20');
  assert.equal(withRichText?.elements[5].type, 'embed');
  assert.equal(withRichText?.elements[5].embedUrl, 'https://www.youtube-nocookie.com/embed/AbCdEf12345');
  assert.equal(withRichText?.elements[6].type, 'comment');
  assert.equal(withRichText?.elements[6].commentResolved, true);
  assert.deepEqual(withRichText?.elements[2].connectorPoints, [
    { x: 40, y: 10 },
    { x: 60, y: 50 },
  ]);

  const withUnsafeLink = validateCanvasDocumentPayload(
    JSON.stringify({
      elements: [{
        id: 'unsafe-link',
        type: 'rectangle',
        x: 0,
        y: 0,
        width: 100,
        height: 60,
        linkUrl: 'javascript:alert(1)',
      }],
    })
  );
  assert.equal(withUnsafeLink?.elements[0].linkUrl, undefined);

  const withUnsafeEmbed = validateCanvasDocumentPayload(
    JSON.stringify({
      elements: [{
        id: 'unsafe-embed',
        type: 'embed',
        x: 0,
        y: 0,
        width: 480,
        height: 300,
        embedUrl: 'javascript:alert(1)',
      }],
    })
  );
  assert.equal(withUnsafeEmbed, null);
});

test('validateAndMaterializeImportedJson imports valid board and materializes image blobs into IndexedDB', async () => {
  await resetIndexedDb();

  // 1x1 transparent PNG base64
  const pngDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

  const payload = JSON.stringify({
    version: 1,
    title: 'Import Validé',
    theme: 'dark',
    showGrid: false,
    viewport: { panX: 50, panY: 80, zoom: 1.25 },
    elements: [
      {
        id: 'n1',
        type: 'rectangle',
        x: 100,
        y: 100,
        width: 160,
        height: 80,
        text: 'Service',
      },
      {
        id: 'img1',
        type: 'image',
        x: 320,
        y: 100,
        width: 64,
        height: 64,
        imageDataUrl: pngDataUrl,
        imageName: 'capture-ecran.png',
      },
      {
        id: 'comment1',
        type: 'comment',
        x: 520,
        y: 100,
        width: 260,
        height: 140,
        text: 'Commentaire importé',
        commentResolved: true,
      },
      {
        id: 'embed1',
        type: 'embed',
        x: 420,
        y: 100,
        width: 480,
        height: 300,
        embedUrl: 'https://www.youtube-nocookie.com/embed/AbCdEf12345',
        text: 'Vidéo importée',
      },
    ],
  });

  const imported = await validateAndMaterializeImportedJson(payload);
  assert.ok(imported);
  assert.equal(imported.board.title, 'Import Validé');
  assert.equal(imported.theme, 'dark');
  assert.equal(imported.showGrid, false);
  assert.equal(imported.board.elements.length, 4);

  const importedImg = imported.board.elements[1];
  assert.ok(importedImg.assetId);
  assert.equal(importedImg.imageDataUrl, undefined);
  assert.equal(importedImg.imageName, 'capture-ecran.png');

  const storedAsset = await db.assets.get(importedImg.assetId);
  assert.ok(storedAsset);
  assert.equal(storedAsset.boardId, imported.board.id);
  assert.ok(storedAsset.blob.size > 0);

  const importedEmbed = imported.board.elements[3];
  assert.equal(importedEmbed.type, 'embed');
  assert.equal(importedEmbed.embedUrl, 'https://www.youtube-nocookie.com/embed/AbCdEf12345');
  const importedComment = imported.board.elements[2];
  assert.equal(importedComment.type, 'comment');
  assert.equal(importedComment.commentResolved, true);
});


test('getStorageErrorMessage explains quota and browser storage failures', () => {
  assert.match(
    getStorageErrorMessage(new DOMException('Storage full', 'QuotaExceededError')),
    /plein/
  );
  assert.match(
    getStorageErrorMessage(new DOMException('Blocked', 'SecurityError')),
    /bloqué/
  );
  assert.match(
    getStorageErrorMessage(new Error('Unexpected write failure')),
    /sauvegarde locale a échoué/
  );
});

test('JSON import preserves emoji glyphs and custom icon tint', () => {
  const payload = JSON.stringify({
    title: 'Emoji et teinte',
    viewport: { panX: 0, panY: 0, zoom: 1 },
    elements: [
      {
        ...DEFAULT_STYLE,
        id: 'emoji-element',
        type: 'icon',
        x: 0,
        y: 0,
        width: 96,
        height: 96,
        angle: 0,
        seed: 42,
        text: '',
        iconName: 'emoji-visages',
        iconEmoji: '\u{1F9D1}\u200D\u{1F4BB}',
        iconTintColor: '#4DABF7',
      },
    ],
  });
  const validated = validateCanvasDocumentPayload(payload);
  assert.ok(validated);
  assert.equal(validated.elements[0].iconEmoji, '\u{1F9D1}\u200D\u{1F4BB}');
  assert.equal(validated.elements[0].iconTintColor, '#4DABF7');
});
