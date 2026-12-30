// Capture the current WebGL canvas and trigger a download.

export function captureCanvas(canvas, filename = 'xyyg-view.png') {
  try {
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    return true;
  } catch {
    return false;
  }
}

export function shareView(canvas) {
  if (!navigator.share) return captureCanvas(canvas);
  canvas.toBlob(blob => {
    if (!blob) return;
    const file = new File([blob], 'xyyg-view.png', { type: 'image/png' });
    navigator.share({ files: [file], title: '信野一高校园' }).catch(() => {});
  }, 'image/png');
  return true;
}
