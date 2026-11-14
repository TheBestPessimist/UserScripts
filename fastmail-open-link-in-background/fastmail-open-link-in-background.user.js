// ==UserScript==
// @name            Fastmail Open Link in Background
// @description     In Fastmail, press `b` to open a link in a background tab
// @version         3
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
     * Link text -> host the link must point to.
     * Subdomains match too: `bandcamp.com` matches `*.bandcamp.com`.
     */
    const LINK_TEXT_TO_HOST = {
        'View on Web': 'youtube.com', // Inoreader emails
        'check it out here': 'bandcamp.com', // Bandcamp new release emails
    };

    const isTyping = (e) => e.isComposing || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.nodeName) || e.target.isContentEditable;

    const findLink = () => [...document.querySelectorAll('#conversation .v-Message-body a[href]')]
        .filter((a) => {
            const host = LINK_TEXT_TO_HOST[a.textContent.trim()];
            return host && (a.hostname === host || a.hostname.endsWith('.' + host));
        })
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
        if (!e.isTrusted || e.repeat || isTyping(e) || e.key !== 'b' || e.ctrlKey || e.altKey || e.metaKey) return;
        const link = findLink();
        if (!link) return;

        e.preventDefault();
        e.stopImmediatePropagation();
        openInBackground(link);
    }, true);
})();
