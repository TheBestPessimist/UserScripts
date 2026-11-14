// ==UserScript==
// @name            Fastmail Open link in Background
// @description     In configured Fastmail labels, press `b` to open a link from the open email in a background tab
// @version         2
// @author          TheBestPessimist
// @namespace       https://git.tbp.land/
// @match           https://app.fastmail.com/*
// @match           https://app.beta.fastmail.com/*
// @run-at          document-start
// @inject-into     content
// @grant           none
// @downloadURL     https://git.tbp.land/UserScripts/raw/master/fastmail-open-link-in-background/fastmail-open-link-in-background.user.js
// ==/UserScript==

/**
 * How the background tab works: the script sends a fake Ctrl+click to a link.
 *
 * Chromium turns a fake Ctrl+click from page JS into a foreground tab, because the real key press (`b`) has no Ctrl.
 * Events created in an extension's isolated world are exempt from that rule, so `@inject-into content` is required: it makes Violentmonkey run this script in an isolated world.
 * See
 * - https://violentmonkey.github.io/posts/inject-into-context/
 * - https://violentmonkey.github.io/api/metadata-block/#inject-into
 * - `NavigationPolicyFromEvent` in https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/core/loader/navigation_policy.cc
 */
(() => {
    /**
     * Label path -> text of the link to open from the email body.
     * The trailing `/` in the path matters because i want to match `/mail/Youtube/` but not match `/mail/Youtube-Music/`.
     */
    const LABEL_PATH_TO_LINK_TEXT = {
        '/mail/Youtube/': 'View on Web',
        '/mail/Youtube-Music/': 'View on Web',
    };

    const isTyping = (e) => e.isComposing || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.nodeName) || e.target.isContentEditable;

    /**
     * The open email's body is part of the Fastmail page (no iframe): `#conversation .v-MessageCard .v-Message-body`.
     * The last match wins, in case a thread shows more than 1 message.
     */
    const findLink = (linkText) => [...document.querySelectorAll('#conversation .v-Message-body a[href]')]
        .filter((a) => a.textContent.trim() === linkText)
        .at(-1);

    const openInBackground = (link) => {
        link.dispatchEvent(new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            view: window,
            ctrlKey: !navigator.platform.startsWith('Mac'),
            metaKey: navigator.platform.startsWith('Mac'),
        }));
    };

    window.addEventListener('keydown', (e) => {
        if (!e.isTrusted || isTyping(e) || e.key !== 'b' || e.ctrlKey || e.altKey || e.metaKey) return;
        const labelPath = Object.keys(LABEL_PATH_TO_LINK_TEXT).find((path) => location.pathname.startsWith(path));
        if (!labelPath) return;

        const link = findLink(LABEL_PATH_TO_LINK_TEXT[labelPath]);
        if (!link) return;

        e.preventDefault();
        e.stopImmediatePropagation();
        openInBackground(link);
    }, true);
})();
