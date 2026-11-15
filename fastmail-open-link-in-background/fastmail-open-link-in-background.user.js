// ==UserScript==
// @name            Fastmail Open Link in Background
// @description     In Fastmail, press `b` to open a link in a background tab, or `v` to open it in a foreground tab
// @version         4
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
 * How it works: the script sends a fake Ctrl+click (background tab) or a fake normal click (foreground tab) to a link.
 * The normal click opens a new tab only because the link has `target="_blank"`.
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
     * Link text -> host the link must point to.
     * Subdomains match too: `bandcamp.com` matches `*.bandcamp.com`.
     */
    const LINK_TEXT_TO_HOST = {
        'View on Web': 'youtube.com', // Inoreader emails
        'check it out here': 'bandcamp.com', // Bandcamp new release emails
    };

    /**
     * Key -> whether the link opens in a background tab (Ctrl+click) instead of a foreground tab (normal click).
     */
    const KEY_OPEN_IN_THE_BACKGROUND = {
        'b': true,
        'v': false,
    };

    const isTyping = (e) => e.isComposing || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.nodeName) || e.target.isContentEditable;

    const findLink = () => [...document.querySelectorAll('#conversation .v-Message-body a[href]')]
        .filter((a) => {
            const host = LINK_TEXT_TO_HOST[a.textContent.trim()];
            return host && (a.hostname === host || a.hostname.endsWith('.' + host));
        })
        .at(-1);

    const openInNewTab = (link, inTheBackground) => {
        link.dispatchEvent(new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            view: window,
            ctrlKey: inTheBackground && !navigator.platform.startsWith('Mac'),
            metaKey: inTheBackground && navigator.platform.startsWith('Mac'),
        }));
    };

    window.addEventListener('keydown', (e) => {
        if (!e.isTrusted || e.repeat || isTyping(e) || !(e.key in KEY_OPEN_IN_THE_BACKGROUND) || e.ctrlKey || e.altKey || e.metaKey) return;
        const link = findLink();
        if (!link) return;

        e.preventDefault();
        e.stopImmediatePropagation();
        openInNewTab(link, KEY_OPEN_IN_THE_BACKGROUND[e.key]);
    }, true);
})();
