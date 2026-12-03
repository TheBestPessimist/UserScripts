// ==UserScript==
// @name            Youtube Close Chat Replay and Send Feedback
// @description     When a video shows the live chat or the chat replay, send YouTube a feedback that I do not want it, then close the chat.
// @version         2
// @author          TheBestPessimist
// @namespace       https://git.tbp.land/
// @match           https://www.youtube.com/live_chat*
// @match           https://www.google.com/tools/feedback/aloha_frame*
// @inject-into     content
// @grant           none
// @downloadURL     https://github.com/TheBestPessimist/UserScripts/raw/master/youtube-close-chat-replay-and-send-feedback/youtube-close-chat-replay-and-send-feedback.user.js
// ==/UserScript==
/**
 * The script runs in 2 frames:
 * - the chat frame `youtube.com/live_chat_replay` (or `/live_chat` for a stream that is live now): it opens the feedback dialog, waits for the result and closes the chat
 * - the feedback frame `google.com/tools/feedback/aloha_frame`, which YouTube creates inside the chat frame: it fills in the feedback form and sends it
 *
 * The 2 frames have different origins, so they talk with `postMessage`.
 * The feedback frame fills in the form only when the chat frame asks for it, so a feedback which I open by hand stays untouched.
 */

const SCRIPT_NAME = "Youtube Close Chat Replay and Send Feedback";

const util = {
    log: (...args) => console.log(`%c${SCRIPT_NAME}:`, "font-weight: bold;color: green;", ...args),
    error: (...args) => console.error(`%c${SCRIPT_NAME}:`, "font-weight: bold;color: red;", ...args),
};

const FEEDBACK_MESSAGE = "do not show chat reply every single time i open wan show or i go full screen. I DO NOT WANT IT IN FULLSCREEN.";

const YOUTUBE_ORIGIN = "https://www.youtube.com";
const GOOGLE_ORIGIN = "https://www.google.com";

const MESSAGE_TYPE = {
    sendFeedbackRequest: `${SCRIPT_NAME}: send feedback request`,
    sendFeedbackRequestReceived: `${SCRIPT_NAME}: send feedback request received`,
    sendFeedbackResult: `${SCRIPT_NAME}: send feedback result`,
};

const CSS = {
    chatMoreOptionsButton: '#live-chat-header-context-menu button',
    chatMenuItem: 'ytd-menu-popup-renderer ytd-menu-navigation-item-renderer tp-yt-paper-item',
    chatCloseButton: '#close-button button',
    feedbackFrame: '#google-feedback iframe',
    feedbackFormIframe: '#google-feedback-iframe',
    feedbackFormTextarea: '.uvFeedbackFeedbackmanagerform-wrapper:not(.uvFeedbackFeedbackmanagerview--hidden) uv-feedback-form textarea',
    feedbackFormSendButton: '.uvFeedbackFeedbackmanagerform-wrapper:not(.uvFeedbackFeedbackmanagerview--hidden) .uvFeedbackFormsubmit-wrapper button',
    feedbackThankYouCloseButton: '.uvFeedbackFeedbackmanagerthank-you-page-wrapper:not(.uvFeedbackFeedbackmanagerview--hidden) .uvFeedbackThankyoupageclose-button-box button',
};

const SEND_FEEDBACK_MENU_ITEM_TEXT = "Send feedback";

const PAUSE_BETWEEN_ACTIONS_MS = 1000;

if (location.origin === YOUTUBE_ORIGIN) {
    runInChatFrame();
} else {
    runInFeedbackFrame();
}

async function runInChatFrame() {
    if (window.top === window) {
        util.log("The chat is a popout window and not the chat next to a video. Nothing to do here.");
        return;
    }

    const chatCloseButton = await waitForElementOrNull(() => document.querySelector(CSS.chatCloseButton), 30_000);
    if (!chatCloseButton) {
        util.error("Did not find the Close button of the chat.");
        return;
    }

    if (window.top.document.fullscreenElement) {
        util.log("The video is in fullscreen. Close the chat without sending feedback.");
        await sleep(PAUSE_BETWEEN_ACTIONS_MS);
        chatCloseButton.click();
        return;
    }

    const isFeedbackSent = await sendFeedback();
    if (!isFeedbackSent) {
        util.error("The feedback was not sent. We leave the chat open, so that I see that the script is broken.");
        return;
    }

    util.log("The feedback was sent. Close the chat.");
    await sleep(PAUSE_BETWEEN_ACTIONS_MS);
    chatCloseButton.click();
}

/** Open the feedback dialog from the ⋮ menu of the chat and wait until the feedback frame sends the feedback. */
async function sendFeedback() {
    const chatMoreOptionsButton = await waitForElementOrNull(() => document.querySelector(CSS.chatMoreOptionsButton), 30_000);
    if (!chatMoreOptionsButton) {
        util.error("Did not find the ⋮ button of the chat.");
        return false;
    }

    await sleep(PAUSE_BETWEEN_ACTIONS_MS);
    // Same as in youtube-auto-dislike: give YouTube a moment to finish building the chat before we click.
    await sleep(1000);
    chatMoreOptionsButton.click();

    const sendFeedbackMenuItem = await waitForElementOrNull(findSendFeedbackMenuItemOrNull, 5_000);
    if (!sendFeedbackMenuItem) {
        util.error(`Did not find the "${SEND_FEEDBACK_MENU_ITEM_TEXT}" item in the ⋮ menu of the chat.`);
        return false;
    }
    await sleep(PAUSE_BETWEEN_ACTIONS_MS);
    sendFeedbackMenuItem.click();

    const feedbackFrame = await waitForElementOrNull(() => document.querySelector(CSS.feedbackFrame), 10_000);
    if (!feedbackFrame) {
        util.error("Did not find the feedback frame.");
        return false;
    }

    return await requestFeedbackFromFeedbackFrame(feedbackFrame.contentWindow);
}

function findSendFeedbackMenuItemOrNull() {
    return [...document.querySelectorAll(CSS.chatMenuItem)]
        .find(item => item.textContent.trim() === SEND_FEEDBACK_MENU_ITEM_TEXT && item.checkVisibility()) ?? null;
}

/** Ask the feedback frame to fill in and send the feedback form. Resolve with true when the feedback was sent. */
function requestFeedbackFromFeedbackFrame(feedbackWindow) {
    return new Promise(resolve => {
        let isRequestReceived = false;

        const onMessage = (event) => {
            if (event.origin !== GOOGLE_ORIGIN) return;
            if (event.data?.type === MESSAGE_TYPE.sendFeedbackRequestReceived) isRequestReceived = true;
            if (event.data?.type === MESSAGE_TYPE.sendFeedbackResult) finish(event.data.isFeedbackSent === true);
        };

        const finish = (isFeedbackSent) => {
            clearInterval(repeatRequestIntervalId);
            clearTimeout(timeoutId);
            window.removeEventListener("message", onMessage);
            resolve(isFeedbackSent);
        };

        window.addEventListener("message", onMessage);

        // The feedback frame is still loading when we get here, and our script in it starts only after that.
        // A message sent before our listener exists is lost, so we repeat the request until the feedback frame confirms it.
        const repeatRequestIntervalId = setInterval(() => {
            if (!isRequestReceived) feedbackWindow.postMessage({type: MESSAGE_TYPE.sendFeedbackRequest}, GOOGLE_ORIGIN);
        }, 500);

        const timeoutId = setTimeout(() => {
            util.error("The feedback frame did not answer in time.");
            finish(false);
        }, 60_000);
    });
}

function runInFeedbackFrame() {
    let hasReceivedSendFeedbackRequest = false;

    window.addEventListener("message", async (event) => {
        if (event.origin !== YOUTUBE_ORIGIN || event.data?.type !== MESSAGE_TYPE.sendFeedbackRequest) return;

        event.source.postMessage({type: MESSAGE_TYPE.sendFeedbackRequestReceived}, YOUTUBE_ORIGIN);
        if (hasReceivedSendFeedbackRequest) return;
        hasReceivedSendFeedbackRequest = true;

        const isFeedbackSent = await fillInAndSendFeedbackForm();
        event.source.postMessage({type: MESSAGE_TYPE.sendFeedbackResult, isFeedbackSent}, YOUTUBE_ORIGIN);
    });
}

/**
 * Fill in the feedback form, send it and close the "Thanks for your feedback!" page.
 *
 * The form lives in the `about:blank` iframe `#google-feedback-iframe` inside the feedback frame.
 * An `about:blank` iframe has the origin of its parent, so we can read its document from here.
 */
async function fillInAndSendFeedbackForm() {
    const findInFeedbackFormOrNull = (selector) => document.querySelector(CSS.feedbackFormIframe)?.contentDocument?.querySelector(selector) ?? null;

    const textarea = await waitForElementOrNull(() => findInFeedbackFormOrNull(CSS.feedbackFormTextarea), 15_000);
    if (!textarea) {
        util.error("Did not find the text box of the feedback form.");
        return false;
    }

    await sleep(PAUSE_BETWEEN_ACTIONS_MS);
    textarea.focus();
    textarea.value = FEEDBACK_MESSAGE;
    // Setting `value` does not dispatch any event, so we dispatch the events that typing dispatches.
    textarea.dispatchEvent(new Event("input", {bubbles: true}));
    textarea.dispatchEvent(new Event("change", {bubbles: true}));

    const sendButton = findInFeedbackFormOrNull(CSS.feedbackFormSendButton);
    if (!sendButton) {
        util.error("Did not find the Send button of the feedback form.");
        return false;
    }
    await sleep(PAUSE_BETWEEN_ACTIONS_MS);
    sendButton.click();
    util.log("Clicked Send in the feedback form.");

    const thankYouCloseButton = await waitForElementOrNull(() => findInFeedbackFormOrNull(CSS.feedbackThankYouCloseButton), 15_000);
    if (!thankYouCloseButton) {
        util.error(`Did not see the "Thanks for your feedback!" page after clicking Send.`);
        return false;
    }
    await sleep(PAUSE_BETWEEN_ACTIONS_MS);
    thankYouCloseButton.click();
    return true;
}

/** Call [findElementOrNull] every 250 ms until it returns an element. Return null after [timeoutMs]. */
async function waitForElementOrNull(findElementOrNull, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const element = findElementOrNull();
        if (element) return element;
        await sleep(250);
    }
    return null;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
