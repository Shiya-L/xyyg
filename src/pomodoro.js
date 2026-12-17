// Class 19 Late-Night Self-Study Pomodoro ("晚自习番茄钟") controller.
export function beijingClockParts(nowMs = Date.now()) {
  const totalSec = Math.floor(nowMs / 1000) + 8 * 3600;
  const sec = ((totalSec % 60) + 60) % 60;
  const totalMin = Math.floor(totalSec / 60);
  const min = ((totalMin % 60) + 60) % 60;
  const hour = ((Math.floor(totalMin / 60) % 24) + 24) % 24;
  return {hour, min, sec, totalSec};
}

export function formatBeijingTime(nowMs = Date.now()) {
  const {hour, min} = beijingClockParts(nowMs);
  return String(hour).padStart(2, '0') + ':' + String(min).padStart(2, '0');
}

export function createPomodoro({panel, onComplete, onStateChange}) {
  const timeEl = panel.querySelector('#pomo-time');
  const phaseEl = panel.querySelector('#pomo-phase');
  const bjEl = panel.querySelector('#pomo-bj');
  const roundsEl = panel.querySelector('#pomo-rounds');
  const toggleBtn = panel.querySelector('#pomo-toggle');
  const resetBtn = panel.querySelector('#pomo-reset');
  const closeBtn = panel.querySelector('#pomo-close');
  const presetBtns = [...panel.querySelectorAll('[data-pomo-min]')];

  let focusMinutes = 25;
  let breakMinutes = 5;
  let phase = 'focus'; // 'focus' | 'break'
  let remainingSec = focusMinutes * 60;
  let running = false;
  let endTime = 0;
  let rounds = 0;
  let open = false;
  let timer = null;

  function fmt(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function render() {
    panel.hidden = !open;
    if (!open) return;
    timeEl.textContent = fmt(remainingSec);
    phaseEl.textContent = phase === 'focus'
      ? (running ? '晚自习专注中' : '晚自习 · 准备开始')
      : (running ? '课间休息中' : '课间休息');
    bjEl.textContent = '北京时间 ' + formatBeijingTime();
    roundsEl.textContent = rounds ? `已完成 ${rounds} 节` : '高三（19）班自习';
    toggleBtn.textContent = running ? '暂停' : (remainingSec < (phase === 'focus' ? focusMinutes : breakMinutes) * 60 ? '继续' : '开始自习');
    for (const btn of presetBtns) {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.pomoMin) === focusMinutes));
    }
  }

  function tick() {
    if (!open) return;
    if (running) {
      remainingSec = Math.max(0, (endTime - Date.now()) / 1000);
      if (remainingSec <= 0) {
        running = false;
        if (phase === 'focus') {
          rounds++;
          phase = 'break';
          remainingSec = breakMinutes * 60;
          onComplete?.('break', rounds);
        } else {
          phase = 'focus';
          remainingSec = focusMinutes * 60;
          onComplete?.('focus', rounds);
        }
        onStateChange?.({open, running, phase});
      }
    }
    render();
  }

  function startLoop() {
    clearInterval(timer);
    timer = setInterval(tick, 500);
  }

  function start() {
    if (running) return;
    running = true;
    endTime = Date.now() + remainingSec * 1000;
    startLoop();
    render();
    onStateChange?.({open, running, phase});
  }

  function pause() {
    if (!running) return;
    remainingSec = Math.max(0, (endTime - Date.now()) / 1000);
    running = false;
    render();
    onStateChange?.({open, running, phase});
  }

  function reset(nextPhase = 'focus') {
    running = false;
    phase = nextPhase;
    remainingSec = (phase === 'focus' ? focusMinutes : breakMinutes) * 60;
    render();
    onStateChange?.({open, running, phase});
  }

  function setOpen(next, autoStart = false) {
    open = !!next;
    if (open) {
      startLoop();
      if (autoStart && !running) start();
      else render();
    } else {
      pause();
      clearInterval(timer);
      render();
    }
    onStateChange?.({open, running, phase});
  }

  toggleBtn.addEventListener('click', () => (running ? pause() : start()));
  resetBtn.addEventListener('click', () => reset('focus'));
  closeBtn.addEventListener('click', () => setOpen(false));
  for (const btn of presetBtns) {
    btn.addEventListener('click', () => {
      focusMinutes = Number(btn.dataset.pomoMin) || 25;
      breakMinutes = focusMinutes >= 45 ? 10 : 5;
      reset('focus');
    });
  }

  return {
    open: (autoStart = false) => setOpen(true, autoStart),
    close: () => setOpen(false),
    toggle: () => setOpen(!open),
    isOpen: () => open,
    isRunning: () => running,
  };
}
