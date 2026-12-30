// Simple overhead minimap overlay.
// Call mount(container) once, then update(x, z, yaw) each frame.

export function createMinimap() {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  canvas.style.cssText = 'position:fixed;bottom:16px;right:16px;width:120px;height:120px;border:2px solid #fff8;border-radius:8px;background:#1a1a1acc;pointer-events:none;z-index:40;';
  const ctx = canvas.getContext('2d');
  let mounted = false;

  function mount(parent = document.body) {
    if (mounted) return;
    parent.appendChild(canvas);
    mounted = true;
  }

  function update(x, z, yaw = 0) {
    if (!mounted) return;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    // Campus bounds roughly -270..300 x, -260..20 z
    const scale = 0.22;
    const cx = w / 2, cy = h / 2;
    const px = cx + x * scale;
    const pz = cy + z * scale;
    // Background grid
    ctx.strokeStyle = '#ffffff22';
    ctx.lineWidth = 1;
    for (let i = 0; i < w; i += 20) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    // Player
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(yaw);
    ctx.fillStyle = '#4fc3f7';
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(6, 6); ctx.lineTo(-6, 6); ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Label
    ctx.fillStyle = '#fff';
    ctx.font = '10px sans-serif';
    ctx.fillText(`${x.toFixed(0)}, ${z.toFixed(0)}`, 6, 14);
  }

  return { mount, update, canvas };
}
