/*
 * Every page's licks.js puts its tabs in window.BanjoLicks, and the practice
 * page loads all eight. So this, which loads before them, keeps each page's
 * tabs as they come, with the page they are from.
 */
(function () {
    'use strict';

    const sets = window.BanjoSets = [];
    Object.defineProperty(window, 'BanjoLicks', {
        set(licks) {
            const url = document.currentScript.src.replace(/licks\.js.*$/, '');
            sets.push({ url, page: url.split('/').slice(-2)[0], licks });
        }
    });
})();
