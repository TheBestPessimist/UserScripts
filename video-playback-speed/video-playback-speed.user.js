// ==UserScript==
// @name            Video Playback Speed
// @description     Change video playback speed with keys `[`, `]`, `\`
// @version         1.0.10
// @author          TheBestPessimist
// @run-at          document-end
// @namespace       https://git.tbp.land/
// @grant           none
// @downloadURL     https://github.com/TheBestPessimist/UserScripts/raw/master/video-playback-speed/video-playback-speed.user.js
// ==/UserScript==

// Code taken from: https://greasyfork.org/en/scripts/30506-video-speed-buttons


const vsc = {
    name: "Video Playback Speed",
    getVideo: _ => document.querySelector("video"), // Yep, it's really that simple.
    ev_keydown: function (ev) {
         if (vsc.getVideo() === null)
            return true;
        
        let currentSpeed = vsc.getVideo().playbackRate;
        let newSpeed = currentSpeed;
        let speedDirectionEmoji = "";

        let changeValue = 1.1;
        if (currentSpeed >= 1 && currentSpeed < 2)
            changeValue = 1.2;

        // increase
        if (ev.key === "]") {
            newSpeed = currentSpeed * changeValue;
            speedDirectionEmoji = "↗️";
        }

        // decrease
        else if (ev.key === "[") {
            newSpeed = currentSpeed * (1 / changeValue);
            speedDirectionEmoji = "↘️";
        }

        // reset
        else if (ev.key === "\\") {
            newSpeed = 1;
            speedDirectionEmoji = "▶️"
        } else return true;

        // youtube gives errors for anything outside this range
        newSpeed = clamp(newSpeed, 0.1, 15)

        // i like pretty numbers :^)
        newSpeed = newSpeed.toFixed(2);
        currentSpeed = currentSpeed.toFixed(2);

        if (newSpeed !== currentSpeed) {
            let msg = `Speed ${speedDirectionEmoji}: ${currentSpeed} -> ${newSpeed}`;
            log(msg);
            vsc.getVideo().playbackRate = newSpeed;

            displayMessageOverElement(vsc.getVideo(), msg);
        }
    }
};

let log = (...args) => console.log(`%c${vsc.name}:`, "font-weight: bold;color: orange;", ...args);

function clamp(number, min, max) {
    return Math.max(min, Math.min(number, max));
}

let currentMessageDiv = null; // Keep track of the current message for hiding it

function displayMessageOverElement(element, message) {
    // Get the bounding rectangle of the element
    const rect = element.getBoundingClientRect();

    // Create a new div for the message
    const messageDiv = document.createElement('div');
    messageDiv.textContent = message;
    /**
     * In fullscreen, the browser renders only the fullscreen element (the `<video>` itself when the user clicks the native fullscreen button), so a div appended to `body` is not visible.
     * A popover is rendered in the top layer, above the fullscreen element, so we show the message as a popover.
     */
    messageDiv.popover = 'manual';

    // Style the message div
    Object.assign(messageDiv.style, {
        position: 'fixed',
        inset: 'auto',
        margin: '0',
        border: 'none',
        color: 'inherit',
        top: `${rect.top + 10}px`,
        left: `${rect.left + 10}px`,
        backgroundColor: 'orange',
        // color: 'black',
        'font-size': '20px',
        padding: '5px',
        // border: '1px solid black',
        borderRadius: '5px',
        zIndex: 10_000, // Ensure it appears above other elements
        pointerEvents: 'none', // Prevent interaction with the message
    });


    // Remove any existing message
    if (currentMessageDiv) {
        currentMessageDiv.remove();
        currentMessageDiv = null;
    }

    // Append the message to the document body
    document.body.appendChild(messageDiv);
    messageDiv.showPopover();
    currentMessageDiv = messageDiv; // Set the current message

    // Automatically remove the message after some time
    setTimeout(() => {
        if (messageDiv === currentMessageDiv) {
            messageDiv.remove();
            currentMessageDiv = null;
        }
    }, 1000);
}


document.body.addEventListener("keydown", vsc.ev_keydown);

/**
 * Move the focus from the native fullscreen button to the `<video>` when the video enters or exits fullscreen.
 * After the user clicks the native fullscreen button, the focus stays on that button, and Chrome does not send key events to the page while that button has focus, so `[` and `]` do nothing.
 * When the `<video>` itself has the focus, the page gets the key events, and space pauses the video instead of toggling fullscreen.
 *
 * Apparently this is intended, even though it _feels_ like bad UX:
 * - [HTMLAudioElement exclusively intercepts all keyboard events | StackOverflow](https://stackoverflow.com/questions/77564785/htmlaudioelement-exclusively-intercepts-all-keyboard-events-how-to-override) - blur the element after a control is used
 * - [How to listen on keydown event in video tag? | StackOverflow](https://stackoverflow.com/questions/52911678/how-to-listen-on-keydown-event-in-video-tag) - call video.focus() on play, the same kind of fix as here
 * - [Firefox bug 1502093](https://bugzilla.mozilla.org/show_bug.cgi?id=1502093) - on Windows, the focus stays on the native fullscreen button, so space exits fullscreen instead of pausing.
 */
document.addEventListener("fullscreenchange", ev => {
    if (ev.target.tagName !== "VIDEO")
        return;
    ev.target.focus();
});
log(`loaded`);
