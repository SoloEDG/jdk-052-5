import { useEffect, useRef } from 'react';
import type { ConvergenceReport } from '../lib/convergence';
import type { TailStage } from '../lib/types';

const COARSE_COLOR = '#f0a38f';
const FINE_COLOR = '#a5e9d4';
const CONTACT_COLOR = '#e5cb80';
const ROOT_COLOR = '#c6adf0';

export function TailViewport({ stage, report, frame, precision, showBothPaths }: {
  stage: TailStage; report: ConvergenceReport; frame: number;
  precision: 'coarse' | 'fine'; showBothPaths: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const container = host.current;
    if (!element || !container) return;
    const render = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      element.style.width = width + 'px';
      element.style.height = height + 'px';
      const ctx = element.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(ctx, width, height, stage, report, frame, precision, showBothPaths);
    };
    render();
    const observer = new ResizeObserver(render);
    observer.observe(container);
    return () => observer.disconnect();
  }, [stage, report, frame, precision, showBothPaths]);

  return <div className="tail-viewport" ref={host}>
    <canvas ref={canvas} aria-label="尾链舞台二维视图" />
  </div>;
}

function draw(
  ctx: CanvasRenderingContext2D, width: number, height: number,
  stage: TailStage, report: ConvergenceReport, frame: number,
  precision: 'coarse' | 'fine', showBothPaths: boolean,
) {
  const active = report[precision];
  const allPoints = active.frames.flatMap(state => state.points);
  const rootPoints = stage.rootTrack.map(key => key.position);
  let minX = Math.min(...allPoints.map(p => p[0]), ...rootPoints.map(p => p[0]));
  let maxX = Math.max(...allPoints.map(p => p[0]), ...rootPoints.map(p => p[0]));
  let minY = Math.min(...allPoints.map(p => p[1]));
  let maxY = Math.max(...allPoints.map(p => p[1]));
  for (const barrier of stage.barriers) {
    minX = Math.min(minX, barrier.point[0]);
    maxX = Math.max(maxX, barrier.point[0]);
  }
  const pad = 0.35;
  minX -= pad; maxX += pad; minY -= pad; maxY += pad;
  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);
  const scale = Math.min(width / spanX, height / spanY);
  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;
  const project = (p: readonly [number, number]): [number, number] =>
    [offsetX + (p[0] - minX) * scale, offsetY + (maxY - p[1]) * scale];

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#1c2121';
  ctx.fillRect(0, 0, width, height);
  drawGrid(ctx, width, height, project, minX, minY, spanX, spanY, scale);

  // 挡板：实体侧画阴影，板面画实线
  for (const barrier of stage.barriers) {
    const px = project(barrier.point);
    const tangent: [number, number] = [-barrier.normal[1], barrier.normal[0]];
    const far = 4000;
    const a: [number, number] = [
      barrier.point[0] + tangent[0] * far + barrier.normal[0] * far,
      barrier.point[1] + tangent[1] * far + barrier.normal[1] * far,
    ];
    const b: [number, number] = [
      barrier.point[0] - tangent[0] * far + barrier.normal[0] * far,
      barrier.point[1] - tangent[1] * far + barrier.normal[1] * far,
    ];
    const pa = project(a);
    const pb = project(b);
    ctx.beginPath();
    ctx.moveTo(pa[0], pa[1]);
    ctx.lineTo(pb[0], pb[1]);
    ctx.lineTo(px[0] + tangent[0] * far, px[1] - tangent[1] * far);
    ctx.closePath();
    ctx.fillStyle = 'rgba(240,163,143,0.08)';
    ctx.fill();

    const lineA = project([barrier.point[0] + tangent[0] * far, barrier.point[1] + tangent[1] * far]);
    const lineB = project([barrier.point[0] - tangent[0] * far, barrier.point[1] - tangent[1] * far]);
    ctx.beginPath();
    ctx.setLineDash([7, 5]);
    ctx.moveTo(lineA[0], lineA[1]);
    ctx.lineTo(lineB[0], lineB[1]);
    ctx.strokeStyle = '#f0a38f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f0a38f';
    ctx.font = "600 11px 'IBM Plex Mono', monospace";
    ctx.fillText(barrier.id, px[0] + 7, px[1] - 7);
  }

  // 尾根轨迹
  ctx.beginPath();
  stage.rootTrack.forEach((key, i) => {
    const p = project(key.position);
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  });
  ctx.strokeStyle = ROOT_COLOR;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  const drawPath = (path: readonly (readonly [number, number])[], color: string, widthLine: number) => {
    ctx.beginPath();
    path.forEach((point, i) => {
      const p = project(point);
      if (i === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = widthLine;
    ctx.stroke();
  };

  if (showBothPaths) {
    drawPath(report.coarse.tipPath.slice(0, frame + 1), COARSE_COLOR, 1.4);
    drawPath(report.fine.tipPath.slice(0, frame + 1), FINE_COLOR, 1.8);
  } else {
    drawPath(active.tipPath.slice(0, frame + 1), precision === 'coarse' ? COARSE_COLOR : FINE_COLOR, 1.8);
  }

  // 接触点
  for (const contact of active.contacts) {
    const p = project(contact.point);
    ctx.beginPath();
    ctx.arc(p[0], p[1], 4, 0, Math.PI * 2);
    ctx.fillStyle = CONTACT_COLOR;
    ctx.fill();
    ctx.strokeStyle = '#1c2121';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 当前帧尾链
  const state = active.frames[Math.min(frame, active.frames.length - 1)];
  ctx.beginPath();
  state.points.forEach((point, i) => {
    const p = project(point);
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  });
  ctx.strokeStyle = '#ecece4';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();
  state.points.forEach((point, i) => {
    const p = project(point);
    ctx.beginPath();
    ctx.arc(p[0], p[1], i === 0 ? 5 : i === state.points.length - 1 ? 5 : 3.2, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? ROOT_COLOR : i === state.points.length - 1 ? FINE_COLOR : '#d7ddd9';
    ctx.fill();
  });
}

function drawGrid(
  ctx: CanvasRenderingContext2D, width: number, height: number,
  project: (p: readonly [number, number]) => [number, number],
  minX: number, minY: number, spanX: number, spanY: number, scale: number,
) {
  void project; void minX; void minY; void spanX; void spanY; void scale;
  ctx.strokeStyle = 'rgba(120,140,135,0.16)';
  ctx.lineWidth = 1;
  const step = 44;
  for (let x = step; x < width; x += step) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  }
}
