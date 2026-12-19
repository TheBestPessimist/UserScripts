# Inoreader Remove Feeds From List

On the [Inoreader feeds preferences page](https://www.inoreader.com/preferences/content/feeds), this script adds a text field and a `Remove from list` button above the feeds table.

When you click the button, the script removes from the list every feed row whose text contains your text. The match ignores case and extra whitespace. The row text includes the feed title, the URL and the folder names, so `Youtube: Music` removes every feed in the folder `Youtube: Music`. After each removal, the header above the table changes from `596 feeds` to `596 feeds, 92 in list`.

Use it to exclude some feeds from a bulk operation: remove them from the list, then click "Select all". "Select all" then selects only the feeds that are left.

The script only changes the page in your browser. It does not unsubscribe or delete anything. When you change a filter, the sort order or the limit, Inoreader renders the table again and the removed rows come back.
