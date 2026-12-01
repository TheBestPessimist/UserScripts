// ==UserScript==
// @name            Jira Kanban Hide Columns
// @description     1. Adds one toggle per board column to the Quick Filters bar. Highlighted = hidden. Saved per board. 2. Flagged issues do not count towards column counts or max limits.
// @version         1.5
// @author          TheBestPessimist
// @namespace       https://git.tbp.land/
// @match           *://*/secure/RapidBoard.jspa*
// @grant           none
// @downloadURL     https://github.com/TheBestPessimist/UserScripts/raw/master/jira-kanban-hide-columns/jira-kanban-hide-columns.user.js
// ==/UserScript==

// Column names that get a button. Empty = all columns.
const BUTTONS = [];

function parseMax(text) {
  const m = /max\D*(\d+)/i.exec(text || '');
  return m ? +m[1] : null;
}

function columnState({ total, flagged, max }) {
  const count = total - flagged;
  return { count, over: max != null && count > max };
}

// Flagged cards do not count towards the header number or the max limit.
function fixCounts(doc) {
  let writes = 0;
  for (const header of doc.querySelectorAll('#ghx-column-headers .ghx-column[data-id]')) {
    const qty = header.querySelector('.ghx-qty h6');
    if (!qty) continue;
    const id = header.dataset.id;
    const maxEls = [...header.querySelectorAll('.ghx-constraint')].filter(c => parseMax(c.textContent) != null);
    const cells = [...doc.querySelectorAll(`#ghx-pool .ghx-column[data-column-id="${id}"]`)];
    const cards = cells.flatMap(c => [...c.querySelectorAll('.ghx-issue')]);
    const flagged = cards.filter(c => c.classList.contains('ghx-flagged')).length;
    const { count, over } = columnState({ total: cards.length, flagged, max: maxEls.length ? parseMax(maxEls[0].textContent) : null });
    const text = qty.textContent.replace(/^(\s*)\d+/, '$1' + count);
    if (text !== qty.textContent) { qty.textContent = text; writes++; }
    for (const el of [header, ...cells, ...maxEls]) {
      const red = { 'ghx-busted-max': over, 'ghx-busted': over || el.classList.contains('ghx-busted-min') };
      for (const [cls, on] of Object.entries(red)) {
        if (el.classList.contains(cls) !== on) { el.classList.toggle(cls, on); writes++; }
      }
    }
  }
  return writes;
}

if (typeof document === 'undefined') {
  module.exports = { parseMax, columnState, fixCounts };
} else {
  const key = 'hide-cols:' + new URLSearchParams(location.search).get('rapidView');
  const hidden = new Set(JSON.parse(localStorage.getItem(key) || '[]'));
  const style = document.head.appendChild(document.createElement('style'));

  // CSS instead of touching the cells, so it survives Jira re-rendering the pool.
  function apply() {
    const ids = [...document.querySelectorAll('#ghx-column-headers .ghx-column[data-id]')].map(h => h.dataset.id);
    style.textContent = [...hidden]
      .map(id => {
        // The drag-and-drop transition overlay is one cell per column in board order.
        // Hide the cell of a hidden column too, or every drop zone after it shifts one column right.
        const n = ids.indexOf(id) + 1;
        const zone = n ? `, .ghx-zone-overlay-column:nth-child(${n})` : '';
        return `.ghx-column[data-id="${id}"], [data-column-id="${id}"]${zone} { display: none !important; }`;
      })
      .join('\n');
    localStorage.setItem(key, JSON.stringify([...hidden]));
  }

  function render() {
    const bar = document.querySelector('#js-work-quickfilters');
    const heads = document.querySelectorAll('#ghx-column-headers .ghx-column[data-id]');
    if (!bar || !heads.length || bar.querySelector('.hc-btn')) return;
    for (const head of heads) {
      const id = head.dataset.id;
      // First non-empty text node = column name; the issue count and min/max limits come after it.
      const name = document.evaluate('.//text()[normalize-space()]', head, null, XPathResult.STRING_TYPE, null).stringValue.trim();
      if (BUTTONS.length && !BUTTONS.includes(name)) {
        // No button means no way to show it again, so do not keep it hidden.
        if (hidden.delete(id)) apply();
        continue;
      }
      const a = bar.appendChild(document.createElement('dd')).appendChild(document.createElement('a'));
      a.href = '#';
      // Jira's classes for the look; hc-btn marks our buttons.
      a.className = 'hc-btn js-quickfilter-button aui-button aui-button-link';
      a.setAttribute('role', 'button');
      a.title = 'Hide / show this column';
      a.textContent = '⊘ ' + name;
      a.classList.toggle('ghx-active', hidden.has(id));
      a.onclick = e => {
        e.preventDefault();
        // js-quickfilter-button has a delegated Jira click handler that would apply a quick filter.
        e.stopPropagation();
        hidden.has(id) ? hidden.delete(id) : hidden.add(id);
        a.classList.toggle('ghx-active', hidden.has(id));
        apply();
      };
    }
    // The headers exist now, so the overlay rules get their column index.
    apply();
  }

  apply();
  // Jira re-renders the quick filter bar on refresh/filter changes; re-add the buttons when they vanish.
  // ponytail: runs on every body mutation; debounce via requestAnimationFrame if it ever lags.
  new MutationObserver(() => { render(); fixCounts(document); }).observe(document.body, { childList: true, subtree: true });
  render();
  fixCounts(document);
}
