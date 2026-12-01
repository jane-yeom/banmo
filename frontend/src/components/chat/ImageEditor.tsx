'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Crop, Grid3x3, RotateCw, Undo2, X, Check } from 'lucide-react';

/**
 * 채팅 사진 편집기: 자르기 · 모자이크 · 회전 · 되돌리기
 * 모든 처리는 브라우저 캔버스에서 하고, 완료 시 JPEG File 로 돌려준다.
 */

type Mode = 'none' | 'crop' | 'mosaic';
type Rect = { x: number; y: number; w: number; h: number };
type Handle = 'nw' | 'ne' | 'sw' | 'se' | 'move';

const MAX_WORK_SIZE = 2000; // 작업용 캔버스 최대 변 길이
const HISTORY_LIMIT = 20;

const ASPECTS: { label: string; value: number | null }[] = [
  { label: '자유', value: null },
  { label: '1:1', value: 1 },
  { label: '4:3', value: 4 / 3 },
  { label: '3:4', value: 3 / 4 },
  { label: '16:9', value: 16 / 9 },
];

const BRUSHES = [
  { label: '작게', ratio: 0.035 },
  { label: '보통', ratio: 0.06 },
  { label: '크게', ratio: 0.1 },
];

function cloneCanvas(src: HTMLCanvasElement) {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  c.getContext('2d')!.drawImage(src, 0, 0);
  return c;
}

interface ImageEditorProps {
  src: string;
  fileName?: string;
  onCancel: () => void;
  onDone: (file: File, url: string) => void;
}

export default function ImageEditor({ src, fileName = 'image.jpg', onCancel, onDone }: ImageEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const historyRef = useRef<HTMLCanvasElement[]>([]);
  const [historyLen, setHistoryLen] = useState(0);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>('none');
  const [, forceRender] = useState(0);

  // 자르기 상태 (이미지 좌표)
  const [crop, setCrop] = useState<Rect | null>(null);
  const [aspect, setAspect] = useState<number | null>(null);
  const dragRef = useRef<{ handle: Handle; startX: number; startY: number; start: Rect } | null>(null);

  // 모자이크 상태
  const [brushIdx, setBrushIdx] = useState(1);
  const paintingRef = useRef(false);
  const paintedRef = useRef<Set<string>>(new Set());
  const strokeSavedRef = useRef(false);

  // ── 이미지 로드 ──
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_WORK_SIZE / Math.max(img.width, img.height));
      const c = canvasRef.current!;
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      setReady(true);
    };
    img.src = src;
  }, [src]);

  const pushHistory = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    historyRef.current.push(cloneCanvas(c));
    if (historyRef.current.length > HISTORY_LIMIT) historyRef.current.shift();
    setHistoryLen(historyRef.current.length);
  }, []);

  const replaceCanvas = (next: HTMLCanvasElement) => {
    const c = canvasRef.current!;
    c.width = next.width;
    c.height = next.height;
    c.getContext('2d')!.drawImage(next, 0, 0);
    forceRender((n) => n + 1);
  };

  const undo = () => {
    const prev = historyRef.current.pop();
    if (!prev) return;
    replaceCanvas(prev);
    setHistoryLen(historyRef.current.length);
    if (mode === 'crop') setCrop(fullRect());
  };

  // 화면 좌표 → 이미지 좌표
  const toImage = (clientX: number, clientY: number) => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * c.width,
      y: ((clientY - r.top) / r.height) * c.height,
      scale: c.width / r.width,
    };
  };

  const fullRect = (): Rect => {
    const c = canvasRef.current!;
    return { x: 0, y: 0, w: c.width, h: c.height };
  };

  // ── 회전 ──
  const rotate = () => {
    const c = canvasRef.current!;
    pushHistory();
    const r = document.createElement('canvas');
    r.width = c.height;
    r.height = c.width;
    const ctx = r.getContext('2d')!;
    ctx.translate(r.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(c, 0, 0);
    replaceCanvas(r);
    if (mode === 'crop') setCrop(fullRect());
  };

  // ── 자르기 ──
  const fitAspect = (rect: Rect, a: number | null): Rect => {
    if (!a) return rect;
    const c = canvasRef.current!;
    let w = rect.w;
    let h = w / a;
    if (h > c.height) { h = c.height; w = h * a; }
    if (w > c.width) { w = c.width; h = w / a; }
    const x = Math.min(Math.max(0, rect.x + (rect.w - w) / 2), c.width - w);
    const y = Math.min(Math.max(0, rect.y + (rect.h - h) / 2), c.height - h);
    return { x, y, w, h };
  };

  const startCrop = () => {
    setMode('crop');
    setAspect(null);
    setCrop(fullRect());
  };

  const chooseAspect = (a: number | null) => {
    setAspect(a);
    setCrop((prev) => fitAspect(prev ?? fullRect(), a));
  };

  const applyCrop = () => {
    if (!crop) return;
    const c = canvasRef.current!;
    const { x, y, w, h } = crop;
    if (Math.round(w) < 10 || Math.round(h) < 10) return;
    if (Math.round(w) === c.width && Math.round(h) === c.height) { setMode('none'); return; }
    pushHistory();
    const out = document.createElement('canvas');
    out.width = Math.round(w);
    out.height = Math.round(h);
    out.getContext('2d')!.drawImage(c, x, y, w, h, 0, 0, out.width, out.height);
    replaceCanvas(out);
    setMode('none');
    setCrop(null);
  };

  const onCropPointerDown = (e: React.PointerEvent) => {
    if (!crop) return;
    const p = toImage(e.clientX, e.clientY);
    const tol = 28 * p.scale;
    const corners: [Handle, number, number][] = [
      ['nw', crop.x, crop.y],
      ['ne', crop.x + crop.w, crop.y],
      ['sw', crop.x, crop.y + crop.h],
      ['se', crop.x + crop.w, crop.y + crop.h],
    ];
    let handle: Handle | null = null;
    for (const [h, cx, cy] of corners) {
      if (Math.abs(p.x - cx) < tol && Math.abs(p.y - cy) < tol) { handle = h; break; }
    }
    if (!handle && p.x > crop.x && p.x < crop.x + crop.w && p.y > crop.y && p.y < crop.y + crop.h) handle = 'move';
    if (!handle) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    dragRef.current = { handle, startX: p.x, startY: p.y, start: { ...crop } };
  };

  const onCropPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const c = canvasRef.current!;
    const p = toImage(e.clientX, e.clientY);
    const dx = p.x - d.startX;
    const dy = p.y - d.startY;
    const s = d.start;
    const MIN = Math.max(24, c.width * 0.05);

    if (d.handle === 'move') {
      setCrop({
        ...s,
        x: Math.min(Math.max(0, s.x + dx), c.width - s.w),
        y: Math.min(Math.max(0, s.y + dy), c.height - s.h),
      });
      return;
    }

    // 고정점(반대쪽 모서리) 기준으로 새 크기 계산
    const ax = d.handle.includes('w') ? s.x + s.w : s.x;
    const ay = d.handle.includes('n') ? s.y + s.h : s.y;
    let px = Math.min(Math.max(0, (d.handle.includes('w') ? s.x : s.x + s.w) + dx), c.width);
    let py = Math.min(Math.max(0, (d.handle.includes('n') ? s.y : s.y + s.h) + dy), c.height);
    let w = Math.max(MIN, Math.abs(px - ax));
    let h = Math.max(MIN, Math.abs(py - ay));
    if (aspect) {
      if (w / h > aspect) w = h * aspect; else h = w / aspect;
      const maxW = d.handle.includes('w') ? ax : c.width - ax;
      const maxH = d.handle.includes('n') ? ay : c.height - ay;
      if (w > maxW) { w = maxW; h = w / aspect; }
      if (h > maxH) { h = maxH; w = h * aspect; }
    } else {
      w = Math.min(w, d.handle.includes('w') ? ax : c.width - ax);
      h = Math.min(h, d.handle.includes('n') ? ay : c.height - ay);
    }
    setCrop({
      x: d.handle.includes('w') ? ax - w : ax,
      y: d.handle.includes('n') ? ay - h : ay,
      w, h,
    });
  };

  const onCropPointerUp = () => { dragRef.current = null; };

  // ── 모자이크 ──
  const mosaicAt = (ix: number, iy: number) => {
    const c = canvasRef.current!;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    const longSide = Math.max(c.width, c.height);
    const cell = Math.max(8, Math.round(longSide / 45));
    const radius = longSide * BRUSHES[brushIdx].ratio;
    const minCx = Math.floor((ix - radius) / cell);
    const maxCx = Math.floor((ix + radius) / cell);
    const minCy = Math.floor((iy - radius) / cell);
    const maxCy = Math.floor((iy + radius) / cell);

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const x0 = cx * cell, y0 = cy * cell;
        if (x0 < 0 || y0 < 0 || x0 >= c.width || y0 >= c.height) continue;
        const centerX = x0 + cell / 2, centerY = y0 + cell / 2;
        if ((centerX - ix) ** 2 + (centerY - iy) ** 2 > radius * radius) continue;
        const key = `${cx},${cy}`;
        if (paintedRef.current.has(key)) continue;
        paintedRef.current.add(key);
        const w = Math.min(cell, c.width - x0);
        const h = Math.min(cell, c.height - y0);
        const data = ctx.getImageData(x0, y0, w, h).data;
        let r = 0, g = 0, b = 0;
        const n = data.length / 4;
        for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; }
        ctx.fillStyle = `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
        ctx.fillRect(x0, y0, w, h);
      }
    }
  };

  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const paint = (clientX: number, clientY: number) => {
    const p = toImage(clientX, clientY);
    const last = lastPointRef.current;
    // 빠르게 그어도 끊기지 않도록 이전 점과 사이를 보간
    if (last) {
      const c = canvasRef.current!;
      const step = Math.max(c.width, c.height) * BRUSHES[brushIdx].ratio * 0.5;
      const dist = Math.hypot(p.x - last.x, p.y - last.y);
      const n = Math.ceil(dist / step);
      for (let i = 1; i <= n; i++) mosaicAt(last.x + ((p.x - last.x) * i) / n, last.y + ((p.y - last.y) * i) / n);
    } else {
      mosaicAt(p.x, p.y);
    }
    lastPointRef.current = { x: p.x, y: p.y };
  };

  const onMosaicPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    paintingRef.current = true;
    paintedRef.current = new Set();
    lastPointRef.current = null;
    if (!strokeSavedRef.current) { pushHistory(); strokeSavedRef.current = true; }
    paint(e.clientX, e.clientY);
  };
  const onMosaicPointerMove = (e: React.PointerEvent) => {
    if (paintingRef.current) paint(e.clientX, e.clientY);
  };
  const onMosaicPointerUp = () => {
    paintingRef.current = false;
    strokeSavedRef.current = false;
    lastPointRef.current = null;
  };

  // ── 완료 ──
  const finish = () => {
    const c = canvasRef.current!;
    c.toBlob((blob) => {
      if (!blob) return;
      const base = fileName.replace(/\.[^.]+$/, '');
      const file = new File([blob], `${base}-edited.jpg`, { type: 'image/jpeg' });
      onDone(file, URL.createObjectURL(blob));
    }, 'image/jpeg', 0.92);
  };

  // 캔버스 표시 크기 기준 자르기 박스 위치(%)
  const c = canvasRef.current;
  const cropStyle = crop && c ? {
    left: `${(crop.x / c.width) * 100}%`,
    top: `${(crop.y / c.height) * 100}%`,
    width: `${(crop.w / c.width) * 100}%`,
    height: `${(crop.h / c.height) * 100}%`,
  } : null;

  const btn = (active = false): React.CSSProperties => ({
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
    background: 'none', border: 'none', cursor: 'pointer',
    color: active ? '#FFFFFF' : 'rgba(255,255,255,0.6)',
    fontSize: 11, fontWeight: active ? 700 : 500, padding: '4px 10px',
  });

  const chip = (active: boolean): React.CSSProperties => ({
    padding: '6px 12px', borderRadius: 99, border: 'none', cursor: 'pointer',
    fontSize: 12, fontWeight: 600,
    background: active ? '#FFFFFF' : 'rgba(255,255,255,0.14)',
    color: active ? '#111111' : '#FFFFFF',
  });

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 300, background: '#0B0B0C',
      display: 'flex', flexDirection: 'column',
      paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)',
    }}>
      {/* 상단 바 */}
      <div style={{ height: 52, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 8px', flexShrink: 0 }}>
        <button aria-label="편집 취소" onClick={onCancel} style={{ background: 'none', border: 'none', color: 'white', padding: 10, cursor: 'pointer', display: 'flex' }}>
          <X size={22} />
        </button>
        <span style={{ color: 'white', fontSize: 15, fontWeight: 600 }}>
          {mode === 'crop' ? '자르기' : mode === 'mosaic' ? '모자이크' : '사진 편집'}
        </span>
        {mode === 'none' ? (
          <button onClick={finish} disabled={!ready} style={{ background: 'none', border: 'none', color: 'white', padding: '10px 12px', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>
            완료
          </button>
        ) : <span style={{ width: 52 }} />}
      </div>

      {/* 캔버스 영역 */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <div style={{ position: 'relative', display: 'inline-flex', maxWidth: '100%', maxHeight: '100%', touchAction: 'none' }}>
          <canvas
            ref={canvasRef}
            onPointerDown={mode === 'mosaic' ? onMosaicPointerDown : undefined}
            onPointerMove={mode === 'mosaic' ? onMosaicPointerMove : undefined}
            onPointerUp={mode === 'mosaic' ? onMosaicPointerUp : undefined}
            onPointerCancel={mode === 'mosaic' ? onMosaicPointerUp : undefined}
            style={{
              display: 'block', maxWidth: '100%', maxHeight: 'calc(100dvh - 52px - 150px - 32px)',
              objectFit: 'contain', touchAction: 'none',
              cursor: mode === 'mosaic' ? 'crosshair' : 'default',
              opacity: ready ? 1 : 0,
            }}
          />
          {mode === 'crop' && cropStyle && (
            <div
              onPointerDown={onCropPointerDown}
              onPointerMove={onCropPointerMove}
              onPointerUp={onCropPointerUp}
              onPointerCancel={onCropPointerUp}
              style={{ position: 'absolute', inset: 0, touchAction: 'none' }}
            >
              <div style={{
                position: 'absolute', ...cropStyle,
                boxShadow: '0 0 0 9999px rgba(0,0,0,0.55)',
                border: '1.5px solid #FFFFFF', boxSizing: 'border-box', cursor: 'move',
              }}>
                {/* 3분할 안내선 */}
                <div style={{ position: 'absolute', inset: 0, backgroundImage:
                  'linear-gradient(to right, transparent 33.1%, rgba(255,255,255,0.45) 33.3%, transparent 33.5%, transparent 66.5%, rgba(255,255,255,0.45) 66.7%, transparent 66.9%),' +
                  'linear-gradient(to bottom, transparent 33.1%, rgba(255,255,255,0.45) 33.3%, transparent 33.5%, transparent 66.5%, rgba(255,255,255,0.45) 66.7%, transparent 66.9%)' }} />
                {(['nw', 'ne', 'sw', 'se'] as const).map((h) => (
                  <div key={h} style={{
                    position: 'absolute', width: 20, height: 20,
                    borderColor: '#FFFFFF', borderStyle: 'solid', borderWidth: 0,
                    ...(h.includes('n') ? { top: -3, borderTopWidth: 4 } : { bottom: -3, borderBottomWidth: 4 }),
                    ...(h.includes('w') ? { left: -3, borderLeftWidth: 4 } : { right: -3, borderRightWidth: 4 }),
                  }} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 하단 옵션 + 툴바 */}
      <div style={{ flexShrink: 0, height: 150, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 14, paddingBottom: 14 }}>
        {mode === 'crop' && (
          <>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', padding: '0 16px' }}>
              {ASPECTS.map((a) => (
                <button key={a.label} style={chip(aspect === a.value)} onClick={() => chooseAspect(a.value)}>{a.label}</button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 10, padding: '0 16px' }}>
              <button onClick={() => { setMode('none'); setCrop(null); }} style={{ flex: 1, padding: 13, borderRadius: 12, border: 'none', background: 'rgba(255,255,255,0.14)', color: 'white', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>취소</button>
              <button onClick={applyCrop} style={{ flex: 1, padding: 13, borderRadius: 12, border: 'none', background: '#FFFFFF', color: '#111', fontSize: 15, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Check size={18} /> 자르기 적용
              </button>
            </div>
          </>
        )}

        {mode === 'mosaic' && (
          <>
            <p style={{ textAlign: 'center', color: 'rgba(255,255,255,0.6)', fontSize: 12, margin: 0 }}>
              가릴 부분을 손가락으로 문질러 주세요
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', alignItems: 'center' }}>
              {BRUSHES.map((b, i) => (
                <button key={b.label} style={chip(brushIdx === i)} onClick={() => setBrushIdx(i)}>{b.label}</button>
              ))}
              <button onClick={undo} disabled={historyLen === 0} aria-label="되돌리기"
                style={{ ...chip(false), display: 'flex', alignItems: 'center', opacity: historyLen === 0 ? 0.4 : 1 }}>
                <Undo2 size={14} />
              </button>
            </div>
            <div style={{ padding: '0 16px' }}>
              <button onClick={() => setMode('none')} style={{ width: '100%', padding: 13, borderRadius: 12, border: 'none', background: '#FFFFFF', color: '#111', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>
                모자이크 완료
              </button>
            </div>
          </>
        )}

        {mode === 'none' && (
          <div style={{ display: 'flex', justifyContent: 'space-around', padding: '0 12px 8px' }}>
            <button style={btn()} onClick={startCrop} disabled={!ready}><Crop size={22} />자르기</button>
            <button style={btn()} onClick={() => setMode('mosaic')} disabled={!ready}><Grid3x3 size={22} />모자이크</button>
            <button style={btn()} onClick={rotate} disabled={!ready}><RotateCw size={22} />회전</button>
            <button style={{ ...btn(), opacity: historyLen === 0 ? 0.35 : 1 }} onClick={undo} disabled={historyLen === 0}><Undo2 size={22} />되돌리기</button>
          </div>
        )}
      </div>
    </div>
  );
}
