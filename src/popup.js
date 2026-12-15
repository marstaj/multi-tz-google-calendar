(() => {
  const {ALL_ZONES, isValidZone, matchZones} = GcxTime;
  const {loadSettings, saveSettings} = GcxSettings;

  const rowsEl = document.getElementById('rows');
  const statusEl = document.getElementById('status');
  const suggestionsEl = document.getElementById('suggestions');
  const showGoogleInput = document.getElementById('show-google');
  const verticalNamesInput = document.getElementById('vertical-names');

  /** In-memory rows in display order; rows with an empty zone are kept on screen but not saved. */
  let rows = [];

  /**
   * Type-to-filter zone list shown in the page flow under `anchor`, so the popup grows to fit it.
   * Picking a zone fills the input and fires `change`, which saves through the input's own listener.
   */
  function attachZonePicker(input, anchor) {
    let matches = [];
    let active = -1;
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', suggestionsEl.id);
    input.setAttribute('aria-expanded', 'false');

    const setOpen = (open) => {
      suggestionsEl.hidden = !open;
      input.setAttribute('aria-expanded', String(open));
      input.removeAttribute('aria-activedescendant');
    };
    const pick = (zone) => {
      input.value = zone;
      setOpen(false);
      input.dispatchEvent(new Event('change'));
    };
    const show = () => {
      matches = matchZones(input.value, ALL_ZONES);
      active = -1;
      suggestionsEl.replaceChildren(...matches.map((zone, i) => {
        const li = document.createElement('li');
        li.id = `zone-option-${i}`;
        li.textContent = zone;
        li.setAttribute('role', 'option');
        // mousedown, not click: picking must happen before the input loses focus and hides the list.
        li.addEventListener('mousedown', (e) => { e.preventDefault(); pick(zone); });
        return li;
      }));
      anchor.after(suggestionsEl);
      setOpen(matches.length > 0);
    };
    const highlight = (index) => {
      active = index;
      [...suggestionsEl.children].forEach((li, i) => {
        li.classList.toggle('active', i === index);
        li.setAttribute('aria-selected', String(i === index));
      });
      const li = suggestionsEl.children[index];
      if (!li) return;
      input.setAttribute('aria-activedescendant', li.id);
      li.scrollIntoView({block: 'nearest'});
    };

    input.addEventListener('focus', show);
    input.addEventListener('input', show);
    input.addEventListener('blur', () => setOpen(false));
    input.addEventListener('keydown', (e) => {
      if (suggestionsEl.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); highlight(Math.min(active + 1, matches.length - 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(Math.max(active - 1, 0)); }
      else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(matches[active]); }
      else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
    });
  }

  function button(text, title, onClick, disabled = false) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.disabled = disabled;
    b.addEventListener('click', onClick);
    return b;
  }

  function move(index, delta) {
    const [row] = rows.splice(index, 1);
    rows.splice(index + delta, 0, row);
    renderRows();
    persist();
  }

  function renderRows() {
    rowsEl.replaceChildren();
    if (rows.length === 0) {
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = 'No extra time zones yet.';
      rowsEl.append(p);
      return;
    }
    rows.forEach((row, i) => {
      const el = document.createElement('div');
      el.className = 'row';

      const zone = document.createElement('input');
      zone.className = 'zone';
      zone.setAttribute('aria-label', 'Time zone');
      zone.placeholder = 'Type a city, e.g. Tokyo';
      zone.autocomplete = 'off';
      zone.spellcheck = false;
      zone.value = row.zone;
      zone.addEventListener('change', () => { row.zone = zone.value.trim(); persist(); });
      attachZonePicker(zone, el);

      const label = document.createElement('input');
      label.className = 'label';
      label.maxLength = 12;
      label.setAttribute('aria-label', 'Column label');
      label.placeholder = 'Label';
      label.value = row.label;
      label.addEventListener('change', () => { row.label = label.value.trim(); persist(); });

      el.append(
        zone,
        label,
        button('↑', 'Move left', () => move(i, -1), i === 0),
        button('↓', 'Move right', () => move(i, 1), i === rows.length - 1),
        button('✕', 'Remove', () => { rows.splice(i, 1); renderRows(); persist(); }),
      );
      rowsEl.append(el);
    });
  }

  /** Saves only when every non-empty zone is valid; otherwise flags the bad inputs and keeps the stored settings. */
  async function persist() {
    let rowsOk = true;
    rowsEl.querySelectorAll('input.zone').forEach((input, i) => {
      const ok = rows[i].zone === '' || isValidZone(rows[i].zone);
      input.classList.toggle('invalid', !ok);
      rowsOk &&= ok;
    });

    if (!rowsOk) {
      statusEl.textContent = 'Unknown time zone. Type a city and pick it from the list.';
      return;
    }
    try {
      await saveSettings({
        zones: rows.filter((r) => r.zone !== '').map((r) => ({zone: r.zone, label: r.label})),
        hideGoogleColumn: !showGoogleInput.checked,
        verticalNames: verticalNamesInput.checked,
      });
      statusEl.textContent = '';
    } catch (e) {
      console.error('[multi-tz] Saving settings failed', e);
      statusEl.textContent = `Couldn't save: ${e.message}`;
    }
  }

  async function init() {
    const {settings, dropped} = await loadSettings();
    showGoogleInput.checked = !settings.hideGoogleColumn;
    verticalNamesInput.checked = settings.verticalNames;
    rows = settings.zones.map((z) => ({...z}));
    renderRows();
    if (dropped.length) statusEl.textContent = `Ignored unknown time zones: ${dropped.join(', ')}`;

    // Only after a successful load: saving before it would overwrite the synced zones with an empty list.
    showGoogleInput.addEventListener('change', persist);
    verticalNamesInput.addEventListener('change', persist);
    document.getElementById('add').addEventListener('click', () => {
      rows.push({zone: '', label: ''});
      renderRows();
      rowsEl.querySelector('.row:last-child input.zone').focus();
    });
  }

  init().catch((e) => {
    console.error('[multi-tz] Popup failed to load settings', e);
    statusEl.textContent = `Couldn't load settings: ${e.message}`;
  });
})();
