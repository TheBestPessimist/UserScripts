// ==UserScript==
// @name            Microshitsoft Feces - USE THE FUCKING WEB APP STOP NAGGINNG ME
// @description     Click the "Use the web app instead" button
// @version         1
// @author          TheBestPessimist
// @namespace       https://git.tbp.land/
// @match           https://teams.microsoft.com/dl/launcher/*
// @match           https://teams.cloud.microsoft/dl/launcher/*
// @icon            https://www.google.com/s2/favicons?sz=64&domain=microsoft.com
// @grant           none
// @license         WTFPL
// @downloadURL     https://github.com/TheBestPessimist/UserScripts/raw/master/microshitsoft-feces-use-the-fucking-web-app-stop-nagginng-me/microshitsoft-feces-use-the-fucking-web-app-stop-nagginng-me.user.js
// ==/UserScript==


const THE_ONLY_CORRECT_OPTION = '#openTeamsClientInBrowser';

function clickOpenInBrowserButtonIfPresent() {
    const button = document.querySelector(THE_ONLY_CORRECT_OPTION);
    if (!button) return false;
    button.click();
    return true;
}

new MutationObserver(() => {
    if (clickOpenInBrowserButtonIfPresent()) observer.disconnect();
})
    .observe(document.documentElement, {childList: true, subtree: true});
