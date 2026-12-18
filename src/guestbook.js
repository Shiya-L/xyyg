// Alumni Guestbook ("读报栏 · 校友留言墙") modal controller with year/class filters.
export function createGuestbook({dialog, prepare, onClosed, getDefaultName, toast}) {
  const yearFilter = dialog.querySelector('#gb-filter-year');
  const classFilter = dialog.querySelector('#gb-filter-class');
  const clearBtn = dialog.querySelector('#gb-filter-clear');
  const countEl = dialog.querySelector('#gb-count');
  const listEl = dialog.querySelector('#gb-list');
  const form = dialog.querySelector('#gb-form');
  const nameInput = dialog.querySelector('#gb-name');
  const yearInput = dialog.querySelector('#gb-year');
  const classInput = dialog.querySelector('#gb-class');
  const msgInput = dialog.querySelector('#gb-message');
  const statusEl = dialog.querySelector('#gb-status');
  const submitBtn = dialog.querySelector('#gb-submit');

  let loadedOnce = false;
  let filterTimer = null;

  function formatDate(iso) {
    try {
      const d = new Date(iso);
      const bj = new Date(d.getTime() + (8 * 60 + d.getTimezoneOffset()) * 60000);
      return `${bj.getFullYear()}-${String(bj.getMonth() + 1).padStart(2, '0')}-${String(bj.getDate()).padStart(2, '0')}`;
    } catch {
      return '';
    }
  }

  function populateYearOptions(years) {
    const prev = yearFilter.value;
    const opts = [''];
    for (const y of years) if (!opts.includes(y)) opts.push(y);
    yearFilter.replaceChildren(...opts.map(v => {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = v || '全部届别';
      return o;
    }));
    if (opts.includes(prev)) yearFilter.value = prev;
  }

  function renderEntries(entries, total) {
    countEl.textContent = total === 0
      ? '暂无校友寄语'
      : entries.length === total
        ? `共 ${total} 条校友寄语`
        : `筛选出 ${entries.length} / ${total} 条`;
    if (!entries.length) {
      const empty = document.createElement('li');
      empty.className = 'gb-empty';
      empty.textContent = total === 0
        ? '读报栏还是空的，来写下第一条校友寄语吧！'
        : '当前筛选条件下还没有留言，试试清除筛选吧。';
      listEl.replaceChildren(empty);
      return;
    }
    listEl.replaceChildren(...entries.map(item => {
      const li = document.createElement('li');
      li.className = 'gb-card';
      const head = document.createElement('div');
      head.className = 'gb-head';
      const author = document.createElement('strong');
      author.textContent = item.name;
      const meta = document.createElement('span');
      meta.className = 'gb-tags';
      const yTag = document.createElement('em');
      yTag.textContent = item.year;
      meta.append(yTag);
      if (item.className) {
        const cTag = document.createElement('em');
        cTag.className = 'cls';
        cTag.textContent = item.className;
        meta.append(cTag);
      }
      const date = document.createElement('time');
      date.textContent = formatDate(item.createdAt);
      head.append(author, meta, date);

      const body = document.createElement('p');
      body.textContent = item.message;
      li.append(head, body);
      return li;
    }));
  }

  async function refresh() {
    statusEl.textContent = '';
    const params = new URLSearchParams();
    if (yearFilter.value) params.set('year', yearFilter.value);
    if (classFilter.value.trim()) params.set('class', classFilter.value.trim());
    const qs = params.toString();
    try {
      const res = await fetch('/api/guestbook' + (qs ? '?' + qs : ''), {cache: 'no-store'});
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      populateYearOptions(data.years || []);
      renderEntries(data.entries || [], data.total ?? 0);
      loadedOnce = true;
    } catch {
      statusEl.textContent = '暂时无法读取留言墙，请稍后重试。';
    }
  }

  function open() {
    prepare?.();
    if (!nameInput.value.trim()) {
      const def = getDefaultName?.();
      if (def) nameInput.value = def;
    }
    dialog.showModal();
    refresh();
  }

  yearFilter.addEventListener('change', refresh);
  classFilter.addEventListener('input', () => {
    clearTimeout(filterTimer);
    filterTimer = setTimeout(refresh, 240);
  });
  clearBtn.addEventListener('click', () => {
    yearFilter.value = '';
    classFilter.value = '';
    refresh();
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const payload = {
      name: nameInput.value.trim(),
      year: yearInput.value.trim(),
      className: classInput.value.trim(),
      message: msgInput.value.trim(),
    };
    if (!payload.name || !payload.year || !payload.message) {
      statusEl.textContent = '请填写署名、届别和留言内容。';
      return;
    }
    submitBtn.disabled = true;
    statusEl.textContent = '正在贴到读报栏…';
    try {
      const res = await fetch('/api/guestbook', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        statusEl.textContent = data.error || '发送失败，请稍后再试。';
        return;
      }
      msgInput.value = '';
      yearFilter.value = '';
      classFilter.value = '';
      statusEl.textContent = '已贴上校友留言墙！';
      toast?.('留言已发布到读报栏');
      await refresh();
    } catch {
      statusEl.textContent = '网络异常，请稍后再试。';
    } finally {
      submitBtn.disabled = false;
    }
  });

  dialog.addEventListener('click', e => {
    if (e.target === dialog) {
      const b = dialog.getBoundingClientRect();
      if (e.clientY < b.top || e.clientY > b.bottom || e.clientX < b.left || e.clientX > b.right) dialog.close();
    }
  });
  dialog.addEventListener('close', () => onClosed?.());

  return {open, refresh, isLoaded: () => loadedOnce};
}
