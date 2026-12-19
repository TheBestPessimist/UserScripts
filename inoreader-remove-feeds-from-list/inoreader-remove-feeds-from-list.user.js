// ==UserScript==
// @name            Inoreader Remove Feeds From List
// @description     On the Inoreader feeds preferences page, remove from the list every feed whose row contains a text, e.g. a folder name like `Youtube: Music`. Then "Select all" selects only the feeds that are left.
// @version         1.1
// @author          TheBestPessimist
// @namespace       https://git.tbp.land/
// @match           https://www.inoreader.com/preferences/content/feeds
// @require         https://raw.githubusercontent.com/fuzetsu/userscripts/master/wait-for-elements/wait-for-elements.js
// @grant           none
// @downloadURL     https://github.com/TheBestPessimist/UserScripts/raw/master/inoreader-remove-feeds-from-list/inoreader-remove-feeds-from-list.user.js
// ==/UserScript==

/**
 * We remove the rows from the DOM and do not hide them, because Inoreader's `check_all_subscriptions` checks every `.subscription_checks` checkbox in the DOM, including the hidden ones.
 * Inoreader renders the table again when you change a filter, the sort order or the limit. The removed rows come back then, and we add the form again to the new table.
 */
const FEED_ROWS_SELECTOR = '#preferences_subscriptions_table > tbody > tr[id^="preferences_subscriptions_tr_"]'

function normalizeWhitespace(text) {
    return text.replace(/\s+/g, ' ').trim()
}

function removeFeedRowsContaining(text) {
    const searchedText = normalizeWhitespace(text).toLowerCase()
    if (!searchedText) return 0

    const matchingRows = [...document.querySelectorAll(FEED_ROWS_SELECTOR)]
        .filter(row => normalizeWhitespace(row.textContent).toLowerCase().includes(searchedText))
    matchingRows.forEach(row => row.remove())

    // Inoreader's own function: it updates the "with selected (N):" count at the bottom and the partial state of the "Select all" checkbox.
    window.check_marked_subscriptions_count?.()
    return matchingRows.length
}

/**
 * Update the "596 feeds" header above the table to "596 feeds, 92 in list".
 * Inoreader renders this header on the server and its JS never updates it.
 * The number is the count of all feeds in the account and not the count of rows in the table, so we keep it and append the count of rows left.
 */
function updateFeedCountHeader(leftRowCount) {
    const header = document.querySelector('#preferences_subscriptions_inner label[for="usage_limit_display"]')
    if (!header) return

    header.dataset.textBeforeRemoval ??= normalizeWhitespace(header.textContent)
    header.textContent = `${header.dataset.textBeforeRemoval}, ${leftRowCount} in list`
}

function addRemoveFeedsForm(table) {
    const form = document.createElement('form')
    form.className = 'flex py-2'
    form.style.gap = '8px'
    form.innerHTML = `
        <input type="text" class="form-control form-sm" placeholder="Remove rows containing, e.g. Youtube: Music" style="max-width: 400px">
        <button type="submit" class="btn btn-sm btn-outline-primary">Remove from list</button>
        <span class="text-sm text-muted-color"></span>
    `
    const input = form.querySelector('input')
    const status = form.querySelector('span')

    form.addEventListener('submit', event => {
        event.preventDefault()
        const removedRowCount = removeFeedRowsContaining(input.value)
        const leftRowCount = document.querySelectorAll(FEED_ROWS_SELECTOR).length
        status.textContent = `Removed ${removedRowCount} rows containing "${input.value}". ${leftRowCount} rows left.`
        updateFeedCountHeader(leftRowCount)
    })

    table.before(form)
}

waitForElems({
    sel: '#preferences_subscriptions_table',
    onmatch: addRemoveFeedsForm,
})
