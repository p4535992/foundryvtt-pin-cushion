/**
 * Report Pin Cushion diagnostics through the browser console and Foundry notifications.
 * @module
 */

import CONSTANTS from "./constants.js";

// ================================
// Logger utility
// ================================
/** Log module messages with a consistent prefix and optionally notify the current Foundry user. */
export default class Logger {
    /** Read the world's Pin Cushion debug switch. */
    static get DEBUG() {
        return game.settings.get(CONSTANTS.MODULE_ID, "debug");
    }
    // export let debugEnabled = 0;
    // 0 = none, warnings = 1, debug = 2, all = 3

    /**
     * Log a diagnostic when debug mode is enabled.
     * @param {string} msg - Text emitted when debug logging is enabled.
     * @param {...unknown} args - Additional values to include in the browser console.
     */
    static debug(msg, ...args) {
        try {
            if (this.DEBUG) {
                console.log(`DEBUG | ${CONSTANTS.MODULE_ID} | ${msg}`, ...args);
            }
        } catch (e) {
            console.error(e.message);
        }
        return msg;
    }

    /**
     * Write additional values as a grouped module log entry.
     * @param {...unknown} args - Additional values to include in the browser console.
     */
    static logObject(...args) {
        return this.log("", args);
    }

    /**
     * Write a prefixed message to the browser console.
     * @param {string} message - Message text to display.
     * @param {...unknown} args - Additional values to include in the browser console.
     */
    static log(message, ...args) {
        try {
            message = `${CONSTANTS.MODULE_ID} | ${message}`;
            console.log(message.replace("<br>", "\n"), ...args);
        } catch (e) {
            console.error(e.message);
        }
        return message;
    }

    /**
     * Display a Foundry notification and record the same message in the console.
     * @param {string} message - Message text to display.
     * @param {...unknown} args - Additional values to include in the browser console.
     */
    static notify(message, ...args) {
        try {
            message = `${CONSTANTS.MODULE_ID} | ${message}`;
            ui.notifications?.notify(message);
            console.log(message.replace("<br>", "\n"), ...args);
        } catch (e) {
            console.error(e.message);
        }
        return message;
    }

    /**
     * Record an informational message and optionally notify the user.
     * @param {string} info - Informational message.
     * @param {boolean} [notify] - Also display a Foundry notification to the current user.
     * @param {...unknown} args - Additional values to include in the browser console.
     */
    static info(info, notify = false, ...args) {
        try {
            info = `${CONSTANTS.MODULE_ID} | ${info}`;
            if (notify) {
                ui.notifications?.info(info);
            }
            console.log(info.replace("<br>", "\n"), ...args);
        } catch (e) {
            console.error(e.message);
        }
        return info;
    }

    /**
     * Record a warning and optionally notify the user.
     * @param {string} warning - Warning text to report.
     * @param {boolean} [notify] - Also display a Foundry notification to the current user.
     * @param {...unknown} args - Additional values to include in the browser console.
     */
    static warn(warning, notify = false, ...args) {
        try {
            warning = `${CONSTANTS.MODULE_ID} | ${warning}`;
            if (notify) {
                ui.notifications?.warn(warning);
            }
            console.warn(warning.replace("<br>", "\n"), ...args);
        } catch (e) {
            console.error(e.message);
        }
        return warning;
    }

    /**
     * Record diagnostic values as an error without a notification.
     * @param {...unknown} args - Additional values to include in the browser console.
     */
    static errorObject(...args) {
        return this.error("", false, args);
    }

    /**
     * Record the error and return an Error object for the caller to throw if appropriate.
     * @param {Error | string} error - Error or diagnostic message to report.
     * @param {boolean} [notify] - Also display a Foundry notification to the current user.
     * @param {...unknown} args - Additional values to include in the browser console.
     */
    static error(error, notify = true, ...args) {
        try {
            error = `${CONSTANTS.MODULE_ID} | ${error}`;
            if (notify) {
                ui.notifications?.error(error);
            }
            console.error(error.replace("<br>", "\n"), ...args);
        } catch (e) {
            console.error(e.message);
        }
        return new Error(error.replace("<br>", "\n"));
    }

    /**
     * Add a timestamp to a diagnostic warning.
     * @param {string} message - Message text to display.
     */
    static timelog(message) {
        this.warn(Date.now(), message);
    }

    /**
     * Localize a key and trim surrounding whitespace.
     * @param {string} key - Foundry localization key.
     */
    static i18n = (key) => {
        return game.i18n.localize(key)?.trim();
    };

    /**
     * Format a localized message with named replacements.
     * @param {string} key - Foundry localization key.
     * @param {Record<string, unknown>} [data] - Named replacements for the localized message.
     */
    static i18nFormat = (key, data = {}) => {
        return game.i18n.format(key, data)?.trim();
    };

    // setDebugLevel = (debugText): void => {
    //   debugEnabled = { none: 0, warn: 1, debug: 2, all: 3 }[debugText] || 0;
    //   // 0 = none, warnings = 1, debug = 2, all = 3
    //   if (debugEnabled >= 3) CONFIG.debug.hooks = true;
    // };

    /**
     * Build the warning markup for a Pin Cushion dialog.
     * @param {string} message - Message text to display.
     * @param {string} [icon] - Font Awesome CSS classes for the warning icon.
     */
    static dialogWarning(message, icon = "fas fa-exclamation-triangle") {
        return `<p class="${CONSTANTS.MODULE_ID}-dialog">
        <i style="font-size:3rem;" class="${icon}"></i><br><br>
        <strong style="font-size:1.2rem;">${CONSTANTS.MODULE_ID}</strong>
        <br><br>${message}
    </p>`;
    }
}
