window.__ModuleLoader__.load({
  id: 'dsh-tabgrid',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const storageKey = 'dsh-tabgrid.visits.v1';
    const countKey = 'dsh-tabgrid.count.v1';
    const badgesKey = 'dsh-tabgrid.badges.v1';
    function readPreference(key) {
      // Read pre-1.3 preferences until the first write under the new name.
      return localStorage.getItem(key) ?? localStorage.getItem(key.replace(/^dsh-tabgrid\./, 'local.session-glance.'));
    }
    const zh = {
      draft: '草稿', pending: '待处理', unread: '未读', error: '异常',
      badges: 'TabGrid 状态标签', badgeHelp: '显示草稿和任务状态。切换时检查本地已保存的文字草稿，不另存或上传内容。',
      recent: '最近会话', running: '运行中', current: '当前', alone: '没有其他可切换的会话', failed: '会话已不可用', invalid: '没有该编号，请重新选择',
      hint: 'Tab 移动  ·  数字直选  ·  松开 Ctrl 切换  ·  Esc 取消',
      setting: 'TabGrid 显示数量', help: '按 Ctrl+Tab 展开会话速切网格。0 是当前会话，1 是上次查看的会话。默认显示 8 张卡片。',
    };
    const en = {
      draft: 'Draft', pending: 'Waiting', unread: 'Unread', error: 'Error',
      badges: 'TabGrid status labels', badgeHelp: 'Show drafts and task status. Saved text drafts are checked locally when switching, never saved separately or uploaded.',
      recent: 'Recent chats', running: 'Running', current: 'Current', alone: 'No other chats to switch to', failed: 'Chat unavailable', invalid: 'No such number. Choose again.',
      hint: 'Tab to move  ·  Number to select  ·  Release Ctrl to open  ·  Esc to cancel',
      setting: 'TabGrid card count', help: 'Hold Ctrl and press Tab to see recent chats. 0 is current and 1 is previous. The default is 8 cards.',
    };

    function current(list) {
      return Object.values(list.byId).find(row => row.retainedBy.mainView > 0)?.id;
    }
    // Mirror DSH's persisted string and DraftSnapshot formats. Keep only a boolean.
    function hasDraft(id) {
      if (!id) return false;
      try {
        const draft = JSON.parse(localStorage.getItem(`dsh.conversation.${id}`))?.draft;
        const text = typeof draft === 'string' ? draft : draft?.text;
        return typeof text === 'string' && /\S/.test(text);
      } catch { return false; }
    }
    function taskLabel(status, running) {
      if (status?.pendingInteraction) return 'pending';
      if (status?.running ?? running) return 'running';
      if (status?.completionFailed) return 'error';
      return status?.completionUnread ? 'unread' : null;
    }
    function visit(history, id) {
      return id ? [id, ...history.filter(x => x !== id)].slice(0, 40) : history;
    }
    function validCount(value) {
      const n = Number(value);
      return Number.isInteger(n) && n >= 2 && n <= 10 ? n : 8;
    }
    function candidates(list, archived, history, active, count = 8, checkDraft = null) {
      const hidden = new Set(archived);
      const eligible = list.ids.filter(id => {
        const row = list.byId[id];
        if (!row || hidden.has(id) || ['subagent', 'side'].includes(row.origin)) return false;
        return !row.blank || (checkDraft && history.includes(id) && checkDraft(id));
      });
      const available = new Set(eligible);
      const limit = count - 1;
      const ids = history.filter(id => available.has(id) && id !== active);
      // Fill unused places only; an incoming message must never reorder visited chats.
      if (ids.length < limit) {
        const seen = new Set([...ids, active]);
        ids.push(...eligible.filter(id => !seen.has(id))
          .sort((a, b) => list.byId[b].updatedAt - list.byId[a].updatedAt).slice(0, limit - ids.length));
      }
      // Reserve zero even when a panel rather than a chat is open.
      return [active, ...ids.slice(0, limit)];
    }
    function step(ids, index, reverse, active) {
      if (index === -1) return reverse ? ids.length - 1 : Number(ids[0] === active);
      return (index + (reverse ? -1 : 1) + ids.length) % ids.length;
    }

    function controls(ctx, history, show, modalOpen, getCount = () => 8, badgesEnabled = () => false) {
      let pending, timer;
      const list = () => ctx.sessions.list.getSnapshot();
      const archived = () => ctx.workspaces.list.getSnapshot().archivedSessionIds;
      function cancel() {
        clearTimeout(timer);
        pending = undefined;
        show(null);
      }
      function finish() {
        if (!pending) return;
        if (pending.invalid) return cancel();
        const { ids, index, active } = pending;
        const target = ids[index];
        cancel();
        const state = list();
        if (!target || target === active || current(state) !== active) return;
        if (!candidates(state, archived(), [target], active, 2, badgesEnabled() ? hasDraft : null).includes(target)) {
          show({ error: 'failed' });
          timer = setTimeout(cancel, 1100);
          return;
        }
        ctx.uiWorkspace.openSession(target);
      }
      function down(e) {
        if (e.isComposing || e.keyCode === 229) return;
        const ctrl = e.ctrlKey && !e.altKey && !e.metaKey;
        const cycle = ctrl && (e.key === 'Tab' || e.code === 'Backquote');
        // Do not hijack other apps' Ctrl+number bindings outside a switching gesture.
        const digit = pending && ctrl && !e.shiftKey && /^\d$/.test(e.key);
        if (!cycle && !digit && !(pending && e.key === 'Escape')) return;
        if (!pending && (e.defaultPrevented || modalOpen())) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.key === 'Escape') return cancel();
        if (e.repeat) return;
        if (digit) {
          const index = Number(e.key);
          pending = index < pending.ids.length ? { ...pending, index, invalid: false } : { ...pending, invalid: true };
          clearTimeout(timer);
          show(pending);
          return;
        }
        const first = !pending;
        if (first) {
          clearTimeout(timer);
          const state = list();
          const active = current(state);
          const ids = candidates(state, archived(), history.current, active, getCount(), badgesEnabled() ? hasDraft : null);
          pending = { ids, active, index: -1 };
        }
        const { ids, active, index } = pending;
        if (!ids.length || (ids.length === 1 && ids[0] === active)) {
          show({ error: 'alone' });
          pending = undefined;
          timer = setTimeout(cancel, 950);
          return;
        }
        pending = { ids, active, index: step(ids, index, e.shiftKey, active) };
        clearTimeout(timer);
        if (first) timer = setTimeout(() => show(pending), 130);
        else show(pending);
      }
      const up = e => { if (e.key === 'Control') finish(); };
      return { down, up, cancel, dispose: () => clearTimeout(timer) };
    }
    function keyboard(ctx, history, show, getCount, badgesEnabled) {
      const { down, up, cancel, dispose } = controls(ctx, history, show,
        () => document.querySelector('dialog[open], [aria-modal="true"]'), getCount, badgesEnabled);
      const visibility = () => { if (document.hidden) cancel(); };
      window.addEventListener('keydown', down, true);
      window.addEventListener('keyup', up, true);
      window.addEventListener('blur', cancel);
      window.addEventListener('pointerdown', cancel, true);
      document.addEventListener('visibilitychange', visibility);
      return () => {
        dispose();
        window.removeEventListener('keydown', down, true);
        window.removeEventListener('keyup', up, true);
        window.removeEventListener('blur', cancel);
        window.removeEventListener('pointerdown', cancel, true);
        document.removeEventListener('visibilitychange', visibility);
      };
    }

    const accent = 'var(--dsw-alias-state-business-primary)';
    const secondary = 'var(--dsw-alias-label-secondary)';
    const clip = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
    const lines = n => ({ display: '-webkit-box', WebkitLineClamp: n, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' });
    const frame = {
      position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 10000,
      boxSizing: 'border-box', maxWidth: '96vw', maxHeight: '96vh', overflow: 'auto',
      padding: '15px 18px', borderRadius: 18, fontSize: 13, lineHeight: '20px', pointerEvents: 'auto',
      background: 'var(--dsw-alias-bg-module-platform)', color: 'var(--dsw-alias-label-primary)',
      border: '1px solid var(--dsw-alias-border-l4)', boxShadow: '0 12px 52px color-mix(in srgb, currentColor 18%, transparent)',
    };
    const border = 'var(--dsw-alias-border-l4)';
    const surface = 'var(--dsw-alias-bg-module-platform)';
    const tones = {
      draft: 'var(--dsw-alias-state-warn-primary)',
      pending: 'color-mix(in srgb, var(--dsw-alias-brand-primary) 60%, var(--dsw-alias-state-error-primary))',
      running: 'var(--dsw-alias-brand-primary)',
      unread: 'var(--dsw-alias-state-success-primary)',
      error: 'var(--dsw-alias-state-error-primary)',
    };
    function badge(kind, t) {
      const tone = tones[kind];
      if (kind === 'running') {
        return h('svg', {
          role: 'img', 'aria-label': t(kind), viewBox: '0 0 20 20', width: 19, height: 19,
          fill: 'none', stroke: 'currentColor', strokeWidth: 2.4,
          style: { color: tone, flexShrink: 0, display: 'block' },
        },
        h('circle', { cx: 10, cy: 10, r: 7, opacity: 0.2 }),
        h('path', { className: 'tabgrid-running-arc', d: 'M10 3a7 7 0 0 1 6.06 10.5', strokeLinecap: 'round' }));
      }
      return h('span', { style: {
        ...clip, fontWeight: 600, fontSize: 11, lineHeight: '17px', borderRadius: 6, padding: '0 6px',
        color: `color-mix(in srgb, ${tone} 58%, var(--dsw-alias-label-primary))`,
        background: `color-mix(in srgb, ${tone} 11%, ${surface})`,
        border: `1px solid color-mix(in srgb, ${tone} 48%, transparent)`,
      } }, t(kind));
    }
    function Grid({ t, selection, useSessions, useSessionStatus, useMediaQuery, badges }) {
      const { ids, index, active } = selection;
      const rows = useSessions(s => s.byId);
      const statuses = useSessionStatus(s => badges ? s : null);
      const drafts = React.useMemo(() => new Set(badges ? ids.filter(hasDraft) : []), [ids, badges]);
      function labels(id) {
        return [drafts.has(id) && 'draft', badges && taskLabel(statuses?.get(id), rows[id]?.running)].filter(Boolean);
      }
      const narrow = useMediaQuery('(max-width: 660px)');
      const wide = useMediaQuery('(min-width: 1000px)');
      const cols = Math.min(ids.length, narrow || ids.length === 4 ? 2 :
        wide && ids.length === 10 ? 5 : wide && ids.length >= 7 && ids.length !== 9 ? 4 : 3);
      const bands = Math.ceil(ids.length / cols);
      const compact = useMediaQuery(`(max-height: ${Math.ceil((150 + bands * 112) / 0.94)}px)`);
      const height = `clamp(54px, calc((94vh - 150px) / ${bands}), 152px)`;
      return h('div', { style: { ...frame, width: `min(94vw, ${cols * 262 + 28}px)` } },
        h('style', null, `
          @keyframes tabgrid-running-spin { to { transform: rotate(1turn); } }
          @media (prefers-reduced-motion: no-preference) {
            .tabgrid-running-arc { transform-origin: 50% 50%; transform-box: view-box; animation: tabgrid-running-spin 1s linear infinite; }
          }
        `),
        h('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 12, color: secondary } },
          h('span', null, t('recent')), h('span', { role: 'status', style: clip }, selection.invalid ? t('invalid') :
            h(React.Fragment, null,
            h('span', { style: { position: 'absolute', clipPath: 'inset(50%)', width: 1 } }, [rows[ids[index]]?.displayTitle, ...labels(ids[index]).map(k => t(k))].join(' · ')), `#${index}`))),
        h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: height, gap: 10 } },
          ids.map((id, i) => {
            const row = rows[id];
            const tags = labels(id);
            const selected = !selection.invalid && i === index;
            const workspace = row?.cwd?.split(/[/\\]/).filter(Boolean).at(-1);
            const title = row ? row.title || row.displayTitle : t(i === 0 ? 'current' : 'failed');
            return h('div', { key: id ?? 'current-panel', style: {
              display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden',
              padding: compact ? '4px 8px 4px 40px' : 'clamp(6px, 1.6vh, 14px)', borderRadius: 13, position: 'relative',
              boxShadow: `inset 0 0 0 ${selected ? '2px ' + accent : '1px ' + border}`,
              background: selected ? `color-mix(in srgb, ${accent} 10%, ${surface})` : 'var(--dsw-alias-interactive-bg-hover)',
            } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 7, color: secondary, fontSize: 12, ...(compact && { position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)' }) } },
                h('span', { style: { flex: '0 0 24px', lineHeight: '23px', borderRadius: 6, fontWeight: 650, textAlign: 'center', background: selected ? accent : surface, color: selected ? surface : 'inherit' } }, i),
                !compact && h('span', { style: { ...clip, flex: 1 } }, workspace),
                !compact && id === active && h('span', null, t('current'))),
              h('div', { style: { flex: 1, minHeight: 0, display: 'grid', alignItems: 'center', overflow: 'hidden' } },
                h('div', { style: { ...lines(compact ? 1 : narrow || tags.length ? 2 : 3), fontSize: compact ? 15 : 'clamp(15px, 1.7vw, min(21px, 3.2vh))', fontWeight: 640, lineHeight: 1.3 } }, title)),
              tags.length > 0 && h('div', { style: { display: 'flex', gap: 5, flexShrink: 0, paddingTop: compact ? 2 : 4 } },
                ...tags.map(kind => badge(kind, t))));
          })),
        h('div', { style: { fontSize: 12, color: secondary, marginTop: 12, textAlign: 'center' } }, t('hint')));
    }
    return {
      inject: ['slots', 'locale', 'sessions', 'workspaces', 'uiWorkspace', 'uiResponsive', 'uiSession.sessionStatus'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register('tabGrid', { zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en }));
        const t = ctx.locale.bind('tabGrid');
        let fallback = 8;
        function getCount() {
          try { return validCount(readPreference(countKey) ?? fallback); } catch { return fallback; }
        }
        function Preference() {
          const [count, setCount] = React.useState(getCount);
          return h('label', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '12px 0' } },
            h('span', null, h('span', { style: { fontSize: 14, fontWeight: 500 } }, t('setting')),
              h('span', { style: { display: 'block', marginTop: 4, color: secondary, fontSize: 12, lineHeight: 1.5 } }, t('help'))),
            h('select', { value: count, 'aria-label': t('setting'), style: { background: surface, color: 'inherit', border: `1px solid ${border}`, borderRadius: 8, padding: '5px 10px', font: 'inherit' },
              onChange(e) {
                fallback = validCount(e.target.value);
                setCount(fallback);
                try { localStorage.setItem(countKey, String(fallback)); } catch { /* Memory only. */ }
              },
            }, Array.from({ length: 9 }, (_, i) => h('option', { key: i, value: i + 2 }, i + 2))));
        }
        let localBadges;
        function showBadges() {
          if (localBadges !== undefined) return localBadges;
          try { return readPreference(badgesKey) !== 'off'; } catch { return true; }
        }
        function BadgePreference() {
          const [enabled, setEnabled] = React.useState(showBadges);
          return h('label', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '12px 0', cursor: 'pointer' } },
            h('span', null, h('span', { style: { fontSize: 14, fontWeight: 500 } }, t('badges')),
              h('span', { style: { display: 'block', marginTop: 4, color: secondary, fontSize: 12, lineHeight: 1.5 } }, t('badgeHelp'))),
            h('input', { type: 'checkbox', role: 'switch', checked: enabled, 'aria-label': t('badges'),
              style: { flexShrink: 0, width: 18, height: 18, cursor: 'pointer', accentColor: accent },
              onChange(e) {
                const next = e.target.checked;
                setEnabled(next);
                try { localStorage.setItem(badgesKey, next ? 'on' : 'off'); localBadges = undefined; }
                catch { localBadges = next; }
              },
            }));
        }
        function TabGrid({ useSessions, useSessionStatus, useMediaQuery }) {
          const active = useSessions(current);
          const history = React.useRef(null);
          if (!history.current) {
            try {
              history.current = [...new Set(JSON.parse(readPreference(storageKey) || '[]').filter(x => typeof x === 'string'))].slice(0, 40);
            } catch { history.current = []; }
          }
          React.useLayoutEffect(() => {
            if (!active) return;
            history.current = visit(history.current, active);
            try { localStorage.setItem(storageKey, JSON.stringify(history.current)); } catch { /* Memory only. */ }
          }, [active]);
          const [selection, show] = React.useState(null);
          React.useEffect(() => keyboard(ctx, history, show, getCount, showBadges), []);
          if (!selection) return null;
          return selection.error ? h('div', { role: 'status', style: frame }, t(selection.error)) :
            h(Grid, { t, selection, useSessions, useSessionStatus, useMediaQuery, badges: showBadges() });
        }
        const item = 'settings.general.group.interaction.item';
        ctx.slots.inject(item, () => ctx.slots.register({ name: item, id: 'dsh-tabgrid-count', label: () => t('setting'), order: 31 }, Preference));
        ctx.slots.inject(item, () => ctx.slots.register({ name: item, id: 'dsh-tabgrid-badges', label: () => t('badges'), order: 32 }, BadgePreference));
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'dsh-tabgrid', order: 85 }, TabGrid));
      },
    };
  },
});
