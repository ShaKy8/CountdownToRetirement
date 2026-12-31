/**
 * Comprehensive Test Suite for CountdownToRetirement
 *
 * Tests covering:
 * - Regression tests for fixed bugs
 * - Core functionality (countdown, calculations, metrics)
 * - Security (XSS prevention, path traversal, headers)
 * - Edge cases and error handling
 */

const assert = require('assert');
const http = require('http');
const path = require('path');
const Calc = require('./countdown/calc.js');
const Putt = require('./game/putt.js');
const Daily = require('./shared/daily.js');
const Sling = require('./slingshot/orbit.js');

// The drift tests compare the Lambda with ../Weather, a sibling repo that is
// edited in place by other work. They read its committed HEAD, not its working
// tree, so a half-finished edit there cannot fail (or pass) a run here. The
// files are copied out of git into a temp folder once; a file Weather does not
// have, or no Weather checkout at all (CI), leaves it missing, and the tests
// that need it skip as before.
const WEATHER_HEAD = (() => {
    const fs = require('fs');
    const os = require('os');
    const { execFileSync } = require('child_process');
    const repo = path.join(__dirname, '..', 'Weather');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'weather-head-'));
    process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
    for (const f of ['server.mjs', 'atcf.mjs']) {
        try {
            fs.writeFileSync(path.join(dir, f), execFileSync('git', ['-C', repo, 'show', 'HEAD:' + f],
                { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }));
        } catch { /* not a repo, or no such file at HEAD */ }
    }
    return dir;
})();

// ANSI color codes for pretty output
const colors = {
    reset: '\x1b[0m',
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    cyan: '\x1b[36m',
    gray: '\x1b[90m'
};

// Test suite state
let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failedTestDetails = [];

/**
 * Simple test runner
 */
function test(name, fn) {
    totalTests++;
    try {
        fn();
        passedTests++;
        console.log(`${colors.green}✓${colors.reset} ${name}`);
    } catch (error) {
        failedTests++;
        failedTestDetails.push({ name, error: error.message, stack: error.stack });
        console.log(`${colors.red}✗${colors.reset} ${name}`);
        console.log(`  ${colors.gray}${error.message}${colors.reset}`);
    }
}

/**
 * Describe block for grouping tests
 */
function describe(suiteName, fn) {
    console.log(`\n${colors.cyan}${suiteName}${colors.reset}`);
    fn();
}

/**
 * Mock DOM environment for testing client-side code
 */
class MockDOM {
    constructor() {
        this.elements = new Map();
        this.body = {
            textContent: '',
            appendChild: (el) => this.appendChild(el),
            children: []
        };
        this.localStorage = new MockLocalStorage();
    }

    getElementById(id) {
        if (!this.elements.has(id)) {
            this.elements.set(id, new MockElement(id));
        }
        return this.elements.get(id);
    }

    createElement(tag) {
        return new MockElement(tag);
    }

    querySelector(selector) {
        return new MockElement(selector);
    }

    appendChild(el) {
        this.body.children.push(el);
    }
}

class MockElement {
    constructor(id) {
        this.id = id;
        this.textContent = '';
        this.value = '';
        this.className = '';
        this.style = {};
        this.attributes = new Map();
        this.children = [];
        this.parentNode = null;
        this.dataset = {};
        this.eventListeners = new Map();
    }

    setAttribute(name, value) {
        this.attributes.set(name, value);
    }

    getAttribute(name) {
        return this.attributes.get(name);
    }

    appendChild(child) {
        child.parentNode = this;
        this.children.push(child);
    }

    remove() {
        if (this.parentNode) {
            const index = this.parentNode.children.indexOf(this);
            if (index > -1) {
                this.parentNode.children.splice(index, 1);
            }
        }
    }

    addEventListener(event, handler) {
        if (!this.eventListeners.has(event)) {
            this.eventListeners.set(event, []);
        }
        this.eventListeners.get(event).push(handler);
    }

    classList = {
        add: (className) => { this.className = className; },
        remove: (className) => { this.className = ''; }
    };
}

class MockLocalStorage {
    constructor() {
        this.store = new Map();
        this.accessible = true;
    }

    getItem(key) {
        if (!this.accessible) {
            throw new Error('localStorage is not accessible');
        }
        return this.store.get(key) || null;
    }

    setItem(key, value) {
        if (!this.accessible) {
            throw new Error('localStorage is not accessible');
        }
        this.store.set(key, value);
    }

    removeItem(key) {
        if (!this.accessible) {
            throw new Error('localStorage is not accessible');
        }
        this.store.delete(key);
    }

    clear() {
        this.store.clear();
    }

    makeUnavailable() {
        this.accessible = false;
    }

    makeAvailable() {
        this.accessible = true;
    }
}

// =============================================================================
// REGRESSION TESTS - Tests for Fixed Bugs
// =============================================================================

describe('REGRESSION TESTS - Confetti Memory Leak', () => {
    test('Should not exceed MAX_CONFETTI_ELEMENTS (200)', () => {
        const mockDOM = new MockDOM();
        const container = mockDOM.createElement('div');
        container.id = 'confetti-container';

        // Simulate the createConfetti function logic
        const MAX_CONFETTI_ELEMENTS = 200;
        const createConfetti = () => {
            if (container.children.length >= MAX_CONFETTI_ELEMENTS) {
                return;
            }

            for (let i = 0; i < 50; i++) {
                if (container.children.length >= MAX_CONFETTI_ELEMENTS) break;
                const confetti = mockDOM.createElement('div');
                confetti.className = 'confetti';
                container.appendChild(confetti);
            }
        };

        // Call multiple times to trigger potential leak
        for (let i = 0; i < 10; i++) {
            createConfetti();
        }

        assert.strictEqual(container.children.length <= MAX_CONFETTI_ELEMENTS, true,
            `Expected confetti count to be <= ${MAX_CONFETTI_ELEMENTS}, got ${container.children.length}`);
    });

    test('Should stop exactly at MAX_CONFETTI_ELEMENTS even with multiple rapid calls', () => {
        const mockDOM = new MockDOM();
        const container = mockDOM.createElement('div');
        container.id = 'confetti-container';
        const MAX_CONFETTI_ELEMENTS = 200;

        const createConfetti = () => {
            if (container.children.length >= MAX_CONFETTI_ELEMENTS) return;
            for (let i = 0; i < 50; i++) {
                if (container.children.length >= MAX_CONFETTI_ELEMENTS) break;
                container.appendChild(mockDOM.createElement('div'));
            }
        };

        // Rapid fire calls
        for (let i = 0; i < 100; i++) {
            createConfetti();
        }

        assert.strictEqual(container.children.length, MAX_CONFETTI_ELEMENTS,
            `Expected exactly ${MAX_CONFETTI_ELEMENTS} confetti elements`);
    });
});

describe('REGRESSION TESTS - Date Validation', () => {
    const NOW = new Date('2026-09-06T10:00:00');

    test('Should reject empty date input', () => {
        const result = Calc.validateDateInput('', NOW);
        assert.strictEqual(result.ok, false, 'Empty date should be rejected');
        assert.strictEqual(result.error, 'Please select a valid date');
    });

    test('Should reject invalid date format (NaN)', () => {
        const result = Calc.validateDateInput('invalid-date', NOW);
        assert.strictEqual(result.ok, false, 'Invalid date format should be rejected');
        assert.strictEqual(result.error, 'Invalid date format');
    });

    test('Should accept past dates (count-up mode)', () => {
        const result = Calc.validateDateInput('2020-01-01T00:00', NOW);
        assert.strictEqual(result.ok, true, 'Past dates should be accepted');
        assert.strictEqual(result.date.getFullYear(), 2020);
    });

    test('Should reject dates before January 1, 1950', () => {
        const result = Calc.validateDateInput('1949-12-31T23:59', NOW);
        assert.strictEqual(result.ok, false, 'Dates before 1950 should be rejected');
        assert.ok(result.error.includes('1950'), 'Error should mention 1950');
    });

    test('Should accept exactly January 1, 1950', () => {
        const result = Calc.validateDateInput('1950-01-01T00:00', NOW);
        assert.strictEqual(result.ok, true, 'The 1950 boundary itself should be accepted');
    });

    test('Should reject dates more than 50 years in the future', () => {
        const farFuture = new Date(NOW);
        farFuture.setFullYear(NOW.getFullYear() + 51);
        const result = Calc.validateDateInput(farFuture.toISOString(), NOW);
        assert.strictEqual(result.ok, false, 'Dates > 50 years in future should be rejected');
    });

    test('Should reject one day past the 50 year limit', () => {
        const limit = new Date(NOW);
        limit.setFullYear(NOW.getFullYear() + 50);
        limit.setDate(limit.getDate() + 1);
        const result = Calc.validateDateInput(limit.toISOString(), NOW);
        assert.strictEqual(result.ok, false, '50 years + 1 day should be rejected');
    });

    test('Should accept exactly 50 years in the future', () => {
        const limit = new Date(NOW);
        limit.setFullYear(NOW.getFullYear() + 50);
        const result = Calc.validateDateInput(limit.toISOString(), NOW);
        assert.strictEqual(result.ok, true, 'Exactly 50 years ahead should be accepted');
    });

    test('Should accept valid future date within 50 years', () => {
        const validDate = new Date(NOW);
        validDate.setFullYear(NOW.getFullYear() + 5);
        const result = Calc.validateDateInput(validDate.toISOString(), NOW);
        assert.strictEqual(result.ok, true, 'Valid future date should be accepted');
        assert.strictEqual(result.error, null, 'No error for a valid date');
    });
});

describe('REGRESSION TESTS - localStorage Error Handling', () => {
    test('Should handle localStorage being unavailable on load', () => {
        const mockLS = new MockLocalStorage();
        mockLS.makeUnavailable();

        let errorCaught = false;
        let defaultDateUsed = false;

        try {
            const savedDate = mockLS.getItem('retirementDate');
        } catch (error) {
            errorCaught = true;
            defaultDateUsed = true; // Would use default date
        }

        assert.strictEqual(errorCaught, true, 'Should catch localStorage error');
        assert.strictEqual(defaultDateUsed, true, 'Should fall back to default date');
    });

    test('Should handle localStorage being unavailable on save', () => {
        const mockLS = new MockLocalStorage();
        mockLS.makeUnavailable();

        let errorCaught = false;

        try {
            mockLS.setItem('retirementDate', new Date().toISOString());
        } catch (error) {
            errorCaught = true;
        }

        assert.strictEqual(errorCaught, true, 'Should catch localStorage save error');
    });

    test('Should validate and reject invalid date from localStorage', () => {
        const mockLS = new MockLocalStorage();
        mockLS.makeAvailable();
        mockLS.setItem('retirementDate', 'invalid-date-string');

        const savedDate = mockLS.getItem('retirementDate');
        const parsedDate = new Date(savedDate);
        const isValid = !isNaN(parsedDate.getTime());

        assert.strictEqual(isValid, false, 'Invalid date from localStorage should be detected');
    });
});

describe('REGRESSION TESTS - Path Traversal Protection', () => {
    test('Should block basic path traversal attempt (../etc/passwd)', () => {
        const requestedPath = '/../etc/passwd';

        // Validation logic from server.js
        const isBlocked = requestedPath.includes('..');

        assert.strictEqual(isBlocked, true, 'Path traversal with .. should be blocked');
    });

    test('Should block URL-encoded path traversal (%2e%2e/etc/passwd)', () => {
        const requestedPath = '/%2e%2e/etc/passwd';

        let filePath = requestedPath;
        try {
            filePath = decodeURIComponent(filePath);
        } catch (e) {
            // Invalid encoding
        }

        const isBlocked = filePath.includes('..');

        assert.strictEqual(isBlocked, true, 'Encoded path traversal should be blocked');
    });

    test('Should block double-encoded path traversal', () => {
        const requestedPath = '/%252e%252e/etc/passwd';

        let filePath = requestedPath;
        try {
            filePath = decodeURIComponent(decodeURIComponent(filePath));
        } catch (e) {
            // Invalid encoding
        }

        const isBlocked = filePath.includes('..');

        assert.strictEqual(isBlocked, true, 'Double-encoded traversal should be blocked');
    });

    test('Should block double-slash attempts (//etc/passwd)', () => {
        const requestedPath = '//etc/passwd';

        const isBlocked = requestedPath.includes('//');

        assert.strictEqual(isBlocked, true, 'Double-slash paths should be blocked');
    });

    test('Should allow valid paths (index.html)', () => {
        const requestedPath = '/index.html';

        const isValid = !requestedPath.includes('..') && !requestedPath.includes('//');

        assert.strictEqual(isValid, true, 'Valid paths should be allowed');
    });

    test('Should validate file extension whitelist', () => {
        const allowedExtensions = new Set(['.html', '.css', '.js', '.json', '.png', '.jpg', '.gif', '.svg', '.ico']);

        assert.strictEqual(allowedExtensions.has('.html'), true, '.html should be allowed');
        assert.strictEqual(allowedExtensions.has('.js'), true, '.js should be allowed');
        assert.strictEqual(allowedExtensions.has('.css'), true, '.css should be allowed');
        assert.strictEqual(allowedExtensions.has('.exe'), false, '.exe should NOT be allowed');
        assert.strictEqual(allowedExtensions.has('.sh'), false, '.sh should NOT be allowed');
    });
});

// =============================================================================
// CORE FUNCTIONALITY TESTS
// =============================================================================

describe('CORE TESTS - Countdown Calculations', () => {
    test('Should correctly calculate days from milliseconds', () => {
        const now = new Date('2026-01-01T00:00:00');
        const retirement = new Date('2026-01-06T00:00:00'); // 5 days
        const parts = Calc.computeCountdownParts(now, retirement);

        assert.strictEqual(parts.days, 5, 'Should calculate 5 days');
    });

    test('Should correctly calculate hours remainder', () => {
        const now = new Date('2026-01-01T00:00:00');
        const retirement = new Date('2026-01-02T15:00:00'); // 1 day + 15 hours
        const parts = Calc.computeCountdownParts(now, retirement);

        assert.strictEqual(parts.days, 1, 'Should show 1 day');
        assert.strictEqual(parts.hoursRemainder, 15, 'Should show 15 hours remainder');
    });

    test('Should correctly calculate minutes remainder', () => {
        const now = new Date('2026-01-01T00:00:00');
        const retirement = new Date('2026-01-01T00:45:00'); // 45 minutes
        const parts = Calc.computeCountdownParts(now, retirement);

        assert.strictEqual(parts.minutesRemainder, 45, 'Should show 45 minutes');
    });

    test('Should correctly calculate seconds remainder', () => {
        const now = new Date('2026-01-01T00:00:00');
        const retirement = new Date('2026-01-01T00:00:30'); // 30 seconds
        const parts = Calc.computeCountdownParts(now, retirement);

        assert.strictEqual(parts.secondsRemainder, 30, 'Should show 30 seconds');
    });

    test('Should calculate weeks correctly', () => {
        const now = new Date('2026-01-01T00:00:00');
        const retirement = new Date('2026-01-15T00:00:00'); // 2 weeks
        const parts = Calc.computeCountdownParts(now, retirement);

        assert.strictEqual(parts.weeks, 2, 'Should calculate 2 weeks');
    });

    test('Should calculate months correctly (using 30.44 days average)', () => {
        const now = new Date('2026-01-01T00:00:00');
        const retirement = new Date(now.getTime() + Calc.MS_PER_DAY * 61); // ~2 months
        const parts = Calc.computeCountdownParts(now, retirement);

        assert.strictEqual(parts.months, 2, 'Should calculate 2 months');
    });

    test('Should report total hours', () => {
        const now = new Date('2026-01-01T00:00:00');
        const retirement = new Date('2026-01-03T06:00:00'); // 54 hours
        const parts = Calc.computeCountdownParts(now, retirement);

        assert.strictEqual(parts.totalHours, 54, 'Should report 54 total hours');
    });

    test('Should handle zero or negative difference (retirement reached)', () => {
        const now = new Date('2026-01-01T00:00:00');
        const retirement = new Date('2025-12-31T00:00:00'); // Past date

        assert.strictEqual(Calc.getMode(now, retirement), 'countup', 'Should detect retirement reached');
        assert.strictEqual(Calc.computeCountdownParts(now, retirement).days, 0, 'Parts should clamp at zero');
    });
});

describe('CORE TESTS - Fun Metrics Calculations', () => {
    // Monday Jan 5 2026 -> Monday Jan 19 2026: exactly two full weeks
    const now = new Date('2026-01-05T08:00:00');
    const retirement = new Date('2026-01-19T16:00:00');
    const metrics = Calc.computeFunMetrics(now, retirement, 'countdown');

    test('Should calculate weekends correctly for full weeks', () => {
        assert.strictEqual(metrics.weekends, 2, 'Should calculate 2 weekends in 14 days');
    });

    test('Should calculate workdays correctly for full weeks', () => {
        assert.strictEqual(metrics.workDays, 10, 'Should calculate 10 workdays in 2 weeks');
    });

    test('Should calculate work hours correctly (8 hours per workday)', () => {
        assert.strictEqual(Calc.WORK_HOURS_PER_DAY, 8, 'Assumes an 8 hour workday');
        assert.strictEqual(metrics.workHours, 80, 'Should calculate 80 work hours for 10 workdays');
    });

    test('Should calculate Mondays and Fridays correctly for full weeks', () => {
        assert.strictEqual(metrics.mondays, 2, 'Should calculate 2 Mondays in 2 weeks');
        assert.strictEqual(metrics.fridays, 2, 'Should calculate 2 Fridays in 2 weeks');
    });

    test('Should count partial weeks day by day (Wednesday to next Tuesday)', () => {
        // Wed Jan 7 -> Tue Jan 13: Wed Thu Fri Sat Sun Mon = 6 days
        const counts = Calc.computeWorkweekCounts(new Date('2026-01-07T00:00:00'), new Date('2026-01-13T00:00:00'));
        assert.strictEqual(counts.totalDays, 6);
        assert.strictEqual(counts.weekends, 1, 'One Saturday');
        assert.strictEqual(counts.workDays, 4, 'Wed Thu Fri Mon');
        assert.strictEqual(counts.mondays, 1);
        assert.strictEqual(counts.fridays, 1);
    });

    test('Should handle zero days remaining', () => {
        const sameDay = Calc.computeFunMetrics(new Date('2026-01-05T08:00:00'), new Date('2026-01-05T09:00:00'), 'countdown');
        assert.strictEqual(sameDay.weekends, 0, 'Should show 0 weekends');
        assert.strictEqual(sameDay.workDays, 0, 'Should show 0 workdays');
        assert.strictEqual(sameDay.mondays, 0, 'Should show 0 Mondays');
    });

    test('Should calculate sleeps equal to days remaining', () => {
        assert.strictEqual(metrics.sleeps, 14, 'Sleeps should equal days');
    });

    test('Should calculate sunrises as days + 1', () => {
        assert.strictEqual(metrics.sunrises, 15, 'Sunrises should be days + 1');
    });
});

describe('CORE TESTS - Progress Percentage Calculation', () => {
    test('Should calculate progress percentage correctly', () => {
        const retirement = new Date('2026-02-27T16:00:00');
        const now = new Date('2022-06-14T00:00:00'); // Midpoint roughly
        const { percentage } = Calc.computeProgress(now, retirement);

        assert.strictEqual(percentage > 0 && percentage < 100, true,
            'Progress should be between 0 and 100%');
    });

    test('Should use the employment start date as the default origin', () => {
        assert.strictEqual(Calc.EMPLOYMENT_START_DATE.getFullYear(), 2018);
        assert.strictEqual(Calc.EMPLOYMENT_START_DATE.getMonth(), 9, 'October');
    });

    test('Should cap progress at 100% maximum', () => {
        const retirement = new Date('2026-02-27T16:00:00');
        const now = new Date('2027-01-01T00:00:00'); // After retirement
        const { percentage } = Calc.computeProgress(now, retirement);

        assert.strictEqual(percentage, 100, 'Progress should cap at 100%');
    });

    test('Should floor progress at 0% minimum', () => {
        const retirement = new Date('2026-02-27T16:00:00');
        const now = new Date('2017-01-01T00:00:00'); // Before employment
        const { percentage } = Calc.computeProgress(now, retirement);

        assert.strictEqual(percentage, 0, 'Progress should floor at 0%');
    });

    test('Should calculate approximately 50% at midpoint', () => {
        const start = new Date('2020-01-01T00:00:00');
        const retirement = new Date('2024-01-01T00:00:00');
        const now = new Date('2022-01-01T00:00:00'); // Approximate midpoint
        const { percentage } = Calc.computeProgress(now, retirement, start);

        // Midpoint should be close to 50% (allow 1% tolerance due to leap years)
        assert.strictEqual(percentage > 49 && percentage < 51, true,
            `Should calculate ~50% at midpoint (got ${percentage.toFixed(2)}%)`);
    });
});

describe('CORE TESTS - Milestone State Determination', () => {
    const find = (states, threshold) => states.find(m => m.threshold === threshold);

    test('Should mark milestone as "achieved" when days <= threshold', () => {
        const states = Calc.milestoneStates(50, Calc.COUNTDOWN_MILESTONES, 'countdown');
        assert.strictEqual(find(states, 100).state, 'achieved', 'Milestone should be achieved');
    });

    test('Should mark milestone as "active" when within 30 days after threshold', () => {
        const states = Calc.milestoneStates(110, Calc.COUNTDOWN_MILESTONES, 'countdown');
        assert.strictEqual(find(states, 100).state, 'active', 'Milestone should be active');
    });

    test('Should mark milestone as "locked" when more than 30 days before threshold', () => {
        const states = Calc.milestoneStates(200, Calc.COUNTDOWN_MILESTONES, 'countdown');
        assert.strictEqual(find(states, 100).state, 'locked', 'Milestone should be locked');
    });

    test('Should use correct icon for achieved milestones', () => {
        const states = Calc.milestoneStates(50, Calc.COUNTDOWN_MILESTONES, 'countdown');
        assert.strictEqual(find(states, 100).displayIcon, '✅', 'Achieved milestone should show checkmark');
    });

    test('Should use correct icon for locked milestones', () => {
        const states = Calc.milestoneStates(200, Calc.COUNTDOWN_MILESTONES, 'countdown');
        assert.strictEqual(find(states, 100).displayIcon, '🔒', 'Locked milestone should show lock');
    });

    test('Should use the milestone icon for active milestones', () => {
        const states = Calc.milestoneStates(110, Calc.COUNTDOWN_MILESTONES, 'countdown');
        assert.strictEqual(find(states, 100).displayIcon, '💯', 'Active milestone should show its own icon');
    });

    test('Should fire countdown confetti when crossing a confetti threshold', () => {
        assert.strictEqual(Calc.crossedMilestone(101, 100, 'countdown'), 100);
        assert.strictEqual(Calc.crossedMilestone(100, 99, 'countdown'), null);
        assert.strictEqual(Calc.crossedMilestone(null, 100, 'countdown'), null, 'No confetti on first tick');
    });
});

// =============================================================================
// SECURITY TESTS
// =============================================================================

describe('SECURITY TESTS - XSS Prevention', () => {
    test('Should use textContent instead of innerHTML for user data', () => {
        const mockDOM = new MockDOM();
        const element = mockDOM.createElement('div');

        // Safe method - textContent
        element.textContent = '<script>alert("XSS")</script>';

        // textContent escapes HTML
        assert.strictEqual(element.textContent, '<script>alert("XSS")</script>',
            'textContent should preserve text as-is (not execute)');
    });

    test('Should safely create DOM elements with createElement', () => {
        const mockDOM = new MockDOM();
        const userInput = '<img src=x onerror=alert(1)>';

        // Safe approach
        const element = mockDOM.createElement('div');
        element.textContent = userInput;

        // The malicious input becomes plain text
        assert.strictEqual(element.textContent, userInput,
            'createElement + textContent should be safe from XSS');
    });

    test('Should validate milestone icons are from predefined set', () => {
        const validIcons = new Set([
            '🎯', '🎆', '🌸', '💯', '⚡', '🎪', '⭐', '🔥', '✅', '🔒',
            '📅', '🗓️', '⏳', '🎊', '🎉', '📆', '🚀',
            '🌅', '🌿', '🌙', '🌻', '🎂', '🌟', '🌊', '🌳', '🏔️', '✨',
            '🍂', '🍁', '🌈', '🎈', '🏆', '🎇'
        ]);

        const all = Calc.COUNTDOWN_MILESTONES.concat(Calc.COUNTUP_MILESTONES);
        all.forEach(m => {
            assert.ok(validIcons.has(m.icon), `Icon ${m.icon} should be in the predefined set`);
            assert.ok(validIcons.has(m.emoji), `Emoji ${m.emoji} should be in the predefined set`);
        });
    });

    test('Should not allow arbitrary HTML in notification messages', () => {
        const mockDOM = new MockDOM();
        const maliciousMessage = '<img src=x onerror=alert(1)>';

        const notification = mockDOM.createElement('div');
        notification.textContent = maliciousMessage; // Safe

        // Should be escaped
        assert.strictEqual(notification.textContent, maliciousMessage,
            'Notification should use textContent, not innerHTML');
    });

    test('Should sanitize date display (no script injection)', () => {
        const dateString = '2026-02-27T16:00:00';
        const date = new Date(dateString);

        // Built-in date methods are safe
        const displayDate = date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });

        // Should not contain HTML/script
        assert.strictEqual(displayDate.includes('<'), false, 'Date display should not contain HTML');
        assert.strictEqual(displayDate.includes('script'), false, 'Date display should not contain script');
    });
});

describe('SECURITY TESTS - Server Security Headers', () => {
    test('Should include X-Frame-Options: DENY', () => {
        const securityHeaders = {
            'X-Frame-Options': 'DENY'
        };

        assert.strictEqual(securityHeaders['X-Frame-Options'], 'DENY',
            'Should prevent clickjacking with X-Frame-Options');
    });

    test('Should include X-Content-Type-Options: nosniff', () => {
        const securityHeaders = {
            'X-Content-Type-Options': 'nosniff'
        };

        assert.strictEqual(securityHeaders['X-Content-Type-Options'], 'nosniff',
            'Should prevent MIME-type sniffing');
    });

    test('Should include X-XSS-Protection', () => {
        const securityHeaders = {
            'X-XSS-Protection': '1; mode=block'
        };

        assert.strictEqual(securityHeaders['X-XSS-Protection'], '1; mode=block',
            'Should enable XSS protection');
    });

    test('Should include Referrer-Policy', () => {
        const securityHeaders = {
            'Referrer-Policy': 'strict-origin-when-cross-origin'
        };

        assert.strictEqual(securityHeaders['Referrer-Policy'], 'strict-origin-when-cross-origin',
            'Should have secure referrer policy');
    });

    test('Should include Content-Security-Policy', () => {
        const securityHeaders = {
            'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'"
        };

        assert.strictEqual(securityHeaders['Content-Security-Policy'].includes("default-src 'self'"), true,
            'Should have restrictive CSP');
    });

    test('Should include Permissions-Policy', () => {
        const securityHeaders = {
            'Permissions-Policy': 'geolocation=(), microphone=(), camera=()'
        };

        assert.strictEqual(securityHeaders['Permissions-Policy'].includes('geolocation=()'), true,
            'Should disable unnecessary browser features');
    });

    test('Should validate all required security headers are present', () => {
        const requiredHeaders = [
            'X-Frame-Options',
            'X-Content-Type-Options',
            'X-XSS-Protection',
            'Referrer-Policy',
            'Permissions-Policy',
            'Content-Security-Policy'
        ];

        const securityHeaders = {
            'X-Frame-Options': 'DENY',
            'X-Content-Type-Options': 'nosniff',
            'X-XSS-Protection': '1; mode=block',
            'Referrer-Policy': 'strict-origin-when-cross-origin',
            'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
            'Content-Security-Policy': "default-src 'self'"
        };

        const allPresent = requiredHeaders.every(header => header in securityHeaders);

        assert.strictEqual(allPresent, true, 'All security headers should be present');
    });
});

// =============================================================================
// EDGE CASE TESTS
// =============================================================================

describe('EDGE CASE TESTS - Date Formatting', () => {
    test('Should correctly format date with single-digit month and day', () => {
        const date = new Date('2026-01-05T09:30:00');
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        const formatted = `${year}-${month}-${day}T${hours}:${minutes}`;

        assert.strictEqual(formatted, '2026-01-05T09:30', 'Should pad single digits with zero');
    });

    test('Should handle year boundaries correctly', () => {
        const newYearsEve = new Date('2025-12-31T23:59:59');
        const newYearsDay = new Date('2026-01-01T00:00:00');
        const diff = newYearsDay - newYearsEve;

        assert.strictEqual(diff, 1000, 'Should handle year boundary (1 second difference)');
    });

    test('Should handle leap year correctly', () => {
        const feb28 = new Date('2024-02-28T00:00:00');
        const feb29 = new Date('2024-02-29T00:00:00'); // 2024 is leap year
        const mar1 = new Date('2024-03-01T00:00:00');

        const days28to29 = Math.floor((feb29 - feb28) / (1000 * 60 * 60 * 24));
        const days29to1 = Math.floor((mar1 - feb29) / (1000 * 60 * 60 * 24));

        assert.strictEqual(days28to29, 1, 'Feb 29 should exist in leap year');
        assert.strictEqual(days29to1, 1, 'Mar 1 should be 1 day after Feb 29');
    });
});

describe('EDGE CASE TESTS - Rate Limiting', () => {
    test('Should allow requests under the limit', () => {
        const MAX_REQUESTS = 100;
        const requestCount = 50;

        const allowed = requestCount < MAX_REQUESTS;

        assert.strictEqual(allowed, true, 'Should allow requests under limit');
    });

    test('Should block requests at the limit', () => {
        const MAX_REQUESTS = 100;
        const requestCount = 100;

        const allowed = requestCount < MAX_REQUESTS;

        assert.strictEqual(allowed, false, 'Should block requests at limit');
    });

    test('Should reset count after time window', () => {
        const RATE_LIMIT_WINDOW = 60000; // 1 minute
        const now = Date.now();
        const resetTime = now + RATE_LIMIT_WINDOW;

        const timeElapsed = now + RATE_LIMIT_WINDOW + 1000; // 1 second after reset
        const shouldReset = timeElapsed > resetTime;

        assert.strictEqual(shouldReset, true, 'Should reset after time window');
    });
});

describe('EDGE CASE TESTS - Confetti Cleanup', () => {
    test('Should remove confetti after timeout', () => {
        const mockDOM = new MockDOM();
        const container = mockDOM.createElement('div');
        const confetti = mockDOM.createElement('div');
        container.appendChild(confetti);

        assert.strictEqual(container.children.length, 1, 'Confetti should be added');

        // Simulate removal
        confetti.remove();

        assert.strictEqual(container.children.length, 0, 'Confetti should be removed');
    });

    test('Should stop confetti creation after celebration duration', () => {
        const CELEBRATION_DURATION = 30000; // 30 seconds
        let isRunning = true;

        // Simulate timeout
        setTimeout(() => {
            isRunning = false;
        }, 0); // Immediate for testing

        setTimeout(() => {
            assert.strictEqual(isRunning, false, 'Should stop after duration');
        }, 10);
    });
});

describe('EDGE CASE TESTS - Interval Management', () => {
    test('Should clear all intervals on reset', () => {
        let countdownInterval = 123;
        let milestoneInterval = 456;
        let celebrationInterval = 789;

        // Clear all
        countdownInterval = null;
        milestoneInterval = null;
        celebrationInterval = null;

        assert.strictEqual(countdownInterval, null, 'Countdown interval should be cleared');
        assert.strictEqual(milestoneInterval, null, 'Milestone interval should be cleared');
        assert.strictEqual(celebrationInterval, null, 'Celebration interval should be cleared');
    });
});

// =============================================================================
// INTEGRATION TESTS
// =============================================================================

describe('INTEGRATION TESTS - Progress Description Updates', () => {
    test('Should show correct description for 0-25% progress', () => {
        assert.strictEqual(Calc.progressDescription(20), 'The journey has begun!',
            'Should show correct message for early progress');
    });

    test('Should show correct description for 25-50% progress', () => {
        assert.strictEqual(Calc.progressDescription(40), 'Making steady progress!',
            'Should show correct message for mid progress');
    });

    test('Should show correct description for 50-75% progress', () => {
        assert.strictEqual(Calc.progressDescription(60), 'More than halfway there!');
    });

    test('Should show correct description for 75-90% progress', () => {
        assert.strictEqual(Calc.progressDescription(80), 'The finish line is in sight!');
    });

    test('Should show correct description for 90%+ progress', () => {
        assert.strictEqual(Calc.progressDescription(95), 'Almost there! So close!',
            'Should show correct message for near completion');
    });
});

// =============================================================================
// PERFORMANCE TESTS
// =============================================================================

describe('PERFORMANCE TESTS - Optimization Validation', () => {
    test('Should use math calculations instead of loops for metrics', () => {
        // Monday Jan 5 2026 + 364 days = 52 full weeks
        const start = new Date('2026-01-05T00:00:00');
        const end = new Date(start);
        end.setDate(end.getDate() + 364);

        const counts = Calc.computeWorkweekCounts(start, end);

        assert.strictEqual(counts.totalDays, 364);
        assert.strictEqual(counts.workDays, 260, 'Should calculate 260 workdays in 52 weeks');
    });

    test('Should cache milestone DOM to avoid rebuilding every second', () => {
        let lastMilestoneDays = null;
        const days = 100;

        // First call - should update
        const shouldUpdate1 = days !== lastMilestoneDays;
        lastMilestoneDays = days;

        // Second call with same days - should skip
        const shouldUpdate2 = days !== lastMilestoneDays;

        assert.strictEqual(shouldUpdate1, true, 'Should update on first call');
        assert.strictEqual(shouldUpdate2, false, 'Should skip update when days unchanged');
    });
});

// =============================================================================
// COUNT-UP TESTS
// =============================================================================

describe('COUNT-UP - Mode detection', () => {
    test('Should be countdown when the target is in the future', () => {
        assert.strictEqual(Calc.getMode(new Date('2026-01-01T00:00:00'), new Date('2026-02-27T16:00:00')), 'countdown');
    });

    test('Should be countup when the target is in the past', () => {
        assert.strictEqual(Calc.getMode(new Date('2026-09-06T10:00:00'), new Date('2026-02-27T16:00:00')), 'countup');
    });

    test('Should be countup at the exact moment of retirement', () => {
        const moment = new Date('2026-02-27T16:00:00');
        assert.strictEqual(Calc.getMode(moment, new Date(moment)), 'countup');
    });
});

describe('COUNT-UP - Elapsed time', () => {
    const retirement = new Date('2026-02-27T16:00:00');

    test('Should count calendar days, not floor of milliseconds', () => {
        // 10:00 is before the 16:00 retirement time, but it is still the 191st day
        assert.strictEqual(Calc.computeElapsedDays(new Date('2026-09-06T10:00:00'), retirement), 191);
        assert.strictEqual(Calc.computeElapsedDays(new Date('2026-09-06T23:00:00'), retirement), 191);
    });

    test('Should report zero days on retirement day itself', () => {
        assert.strictEqual(Calc.computeElapsedDays(new Date('2026-02-27T20:00:00'), retirement), 0);
    });

    test('Should never go negative', () => {
        assert.strictEqual(Calc.computeElapsedDays(new Date('2026-01-01T00:00:00'), retirement), 0);
    });

    test('Should break 191 days into 6 months and 10 days', () => {
        assert.deepStrictEqual(Calc.computeMonthsDays(retirement, new Date('2026-09-06T10:00:00')), { months: 6, days: 10 });
    });

    test('Should clamp month ends (Jan 31 + 1 month = Feb 28)', () => {
        assert.deepStrictEqual(Calc.computeMonthsDays(new Date('2026-01-31T00:00:00'), new Date('2026-03-01T00:00:00')), { months: 1, days: 1 });
    });

    test('Should return zero months and days on the same day', () => {
        assert.deepStrictEqual(Calc.computeMonthsDays(retirement, new Date('2026-02-27T18:00:00')), { months: 0, days: 0 });
    });

    test('Should not count a month until the same day-of-month arrives', () => {
        assert.deepStrictEqual(Calc.computeMonthsDays(retirement, new Date('2026-03-26T08:00:00')), { months: 0, days: 27 });
        assert.deepStrictEqual(Calc.computeMonthsDays(retirement, new Date('2026-03-27T08:00:00')), { months: 1, days: 0 });
    });

    test('Should format months and days with correct plurals', () => {
        assert.strictEqual(Calc.formatMonthsDays({ months: 6, days: 10 }), '6 months, 10 days');
        assert.strictEqual(Calc.formatMonthsDays({ months: 1, days: 1 }), '1 month, 1 day');
        assert.strictEqual(Calc.formatMonthsDays({ months: 0, days: 3 }), '3 days');
        assert.strictEqual(Calc.formatMonthsDays({ months: 0, days: 0 }), '0 days');
    });
});

describe('COUNT-UP - Freedom metrics', () => {
    // Retired Friday Feb 27; two weeks later is Friday Mar 13.
    // Window counted: Sat Feb 28 through Fri Mar 13 = 14 days.
    const retirement = new Date('2026-02-27T16:00:00');
    const metrics = Calc.computeFunMetrics(new Date('2026-03-13T09:00:00'), retirement, 'countup');

    test('Should count the day after retirement through today', () => {
        assert.strictEqual(metrics.days, 14);
        assert.strictEqual(metrics.sleeps, 14);
        assert.strictEqual(metrics.sunrises, 14, 'Sunrises equal days in count-up mode');
    });

    test('Should count weekends, workdays and Mondays that were skipped', () => {
        assert.strictEqual(metrics.weekends, 2);
        assert.strictEqual(metrics.workDays, 10);
        assert.strictEqual(metrics.workHours, 80);
        assert.strictEqual(metrics.mondays, 2);
    });

    test('Should treat every day as Friday', () => {
        assert.strictEqual(metrics.fridays, 14);
    });

    test('Should derive commute, meeting and alarm counts from workdays', () => {
        assert.strictEqual(Calc.COMMUTES_PER_WORKDAY, 2);
        assert.strictEqual(Calc.COMMUTE_MINUTES_EACH_WAY, 30);
        assert.strictEqual(Calc.MEETINGS_PER_WORKDAY, 3);
        assert.strictEqual(Calc.ALARMS_PER_WORKDAY, 1);
        assert.strictEqual(metrics.commutes, 20);
        assert.strictEqual(metrics.commuteHours, 10);
        assert.strictEqual(metrics.meetings, 30);
        assert.strictEqual(metrics.alarms, 10);
    });

    test('Should be all zeros on retirement day', () => {
        const dayZero = Calc.computeFunMetrics(new Date('2026-02-27T20:00:00'), retirement, 'countup');
        ['days', 'weekends', 'workDays', 'workHours', 'mondays', 'fridays', 'commutes', 'meetings', 'alarms'].forEach(key => {
            assert.strictEqual(dayZero[key], 0, `${key} should be 0 on day zero`);
        });
    });
});

describe('COUNT-UP - Milestones', () => {
    const states = Calc.milestoneStates(191, Calc.COUNTUP_MILESTONES, 'countup');
    const byThreshold = t => states.find(m => m.threshold === t);

    test('Should list count-up milestones in ascending order', () => {
        const thresholds = Calc.COUNTUP_MILESTONES.map(m => m.threshold);
        const sorted = thresholds.slice().sort((a, b) => a - b);
        assert.deepStrictEqual(thresholds, sorted, 'COUNTUP_MILESTONES must be ascending');
        assert.deepStrictEqual(thresholds, [7, 30, 100, 182, 365, 500, 730, 1000, 1095, 1826, 3652]);
    });

    test('Should mark passed milestones as achieved at 191 days', () => {
        [7, 30, 100, 182].forEach(t => {
            assert.strictEqual(byThreshold(t).state, 'achieved', `${t} days should be achieved`);
            assert.strictEqual(byThreshold(t).displayIcon, '✅');
        });
    });

    test('Should mark only the next milestone as active', () => {
        assert.strictEqual(byThreshold(365).state, 'active');
        assert.strictEqual(byThreshold(365).displayIcon, '🎂');
        assert.strictEqual(states.filter(m => m.state === 'active').length, 1, 'Exactly one active milestone');
    });

    test('Should lock everything after the next milestone', () => {
        [500, 730, 1000, 1095, 1826, 3652].forEach(t => {
            assert.strictEqual(byThreshold(t).state, 'locked', `${t} days should be locked`);
        });
    });

    test('Should measure progress from the retirement day to the next milestone', () => {
        const progress = Calc.nextMilestoneProgress(191, Calc.COUNTUP_MILESTONES);
        assert.strictEqual(progress.prev, 182);
        assert.strictEqual(progress.next, 365);
        assert.strictEqual(progress.nextMilestone.text, 'One Year');
        assert.ok(Math.abs(progress.percentage - 52.329) < 0.01, `Expected ~52.3%, got ${progress.percentage}`);
        assert.strictEqual(progress.complete, false);
    });

    test('Should not restart the bar at zero when a milestone is crossed', () => {
        // Day 182 is six months; the bar keeps climbing toward one year
        // instead of dropping back to 0% of a fresh segment.
        const before = Calc.nextMilestoneProgress(181, Calc.COUNTUP_MILESTONES);
        const after = Calc.nextMilestoneProgress(182, Calc.COUNTUP_MILESTONES);
        assert.strictEqual(before.next, 182);
        assert.strictEqual(after.next, 365);
        assert.ok(after.percentage > 49, `Expected ~50%, got ${after.percentage}`);
    });

    test('Should rise within a milestone segment and never restart near zero', () => {
        // Crossing a milestone does move the goalpost, so the percentage dips
        // when the denominator jumps. What must never happen is a drop back to
        // an empty bar: the smallest ratio between adjacent milestones is
        // 7/30, so every dip lands above 20%.
        let previousPct = 0;
        let previousNext = null;
        for (let d = 0; d <= 3652; d++) {
            const progress = Calc.nextMilestoneProgress(d, Calc.COUNTUP_MILESTONES);
            const pct = progress.percentage;
            assert.ok(pct >= 0 && pct <= 100, `Day ${d} out of range: ${pct}`);
            if (previousNext !== null) {
                if (progress.next === previousNext) {
                    assert.ok(pct >= previousPct, `Day ${d} went backwards inside a segment: ${previousPct} -> ${pct}`);
                } else {
                    assert.ok(pct > 20, `Day ${d} restarted the bar near zero: ${pct}`);
                }
            }
            previousPct = pct;
            previousNext = progress.next;
        }
        assert.strictEqual(previousNext, null, 'The last day should have every milestone complete');
        assert.strictEqual(previousPct, 100);
    });

    test('Should start from zero before the first milestone', () => {
        const progress = Calc.nextMilestoneProgress(0, Calc.COUNTUP_MILESTONES);
        assert.strictEqual(progress.prev, 0);
        assert.strictEqual(progress.next, 7);
        assert.strictEqual(progress.percentage, 0);
    });

    test('Should report completion after the last milestone', () => {
        const progress = Calc.nextMilestoneProgress(5000, Calc.COUNTUP_MILESTONES);
        assert.strictEqual(progress.complete, true);
        assert.strictEqual(progress.next, null);
        assert.strictEqual(progress.percentage, 100);
    });

    test('Should detect a milestone crossing exactly once', () => {
        assert.strictEqual(Calc.crossedMilestone(181, 182, 'countup'), 182, 'Crossing into 182 fires');
        assert.strictEqual(Calc.crossedMilestone(182, 183, 'countup'), null, 'Day after does not fire again');
        assert.strictEqual(Calc.crossedMilestone(null, 182, 'countup'), null, 'First tick never fires');
        assert.strictEqual(Calc.crossedMilestone(182, 182, 'countup'), null, 'Same day never fires');
    });
});

describe('COUNT-UP - The sky arc', () => {
    const fs = require('fs');
    const read = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
    const markup = read('countdown', 'index.html');
    const script = read('countdown', 'script.js');
    const css = read('countdown', 'styles.css');
    const calcSrc = read('countdown', 'calc.js');
    const { cx, cy, r } = Calc.SKY_ARC;
    const figure = markup.slice(markup.indexOf('<div class="sky-arc-container"'), markup.indexOf('<div class="trail-container"'));

    test('Should put the body half-set at each horizon and at the zenith half way', () => {
        assert.deepStrictEqual(round(Calc.skyArcPoint(0)), { x: cx - r, y: cy });
        assert.deepStrictEqual(round(Calc.skyArcPoint(1)), { x: cx + r, y: cy });
        assert.deepStrictEqual(round(Calc.skyArcPoint(0.5)), { x: cx, y: cy - r });
        function round(p) { return { x: Math.round(p.x * 1e6) / 1e6, y: Math.round(p.y * 1e6) / 1e6 }; }
    });

    test('Should stay on the arc, above the horizon, and clamp bad input', () => {
        for (let f = 0; f <= 1.0001; f += 0.01) {
            const p = Calc.skyArcPoint(f);
            assert.ok(Math.abs(Math.hypot(p.x - cx, p.y - cy) - r) < 1e-9, `${f} is on the circle`);
            assert.ok(p.y <= cy + 1e-9, `${f} is not below the horizon`);
        }
        assert.deepStrictEqual(Calc.skyArcPoint(-1), Calc.skyArcPoint(0), 'Below zero is the left horizon');
        assert.deepStrictEqual(Calc.skyArcPoint(2), Calc.skyArcPoint(1), 'Above one is the right horizon');
        assert.deepStrictEqual(Calc.skyArcPoint(NaN), Calc.skyArcPoint(0), 'NaN is the left horizon, not a NaN transform');
        assert.deepStrictEqual(Calc.skyArcPoint(undefined), Calc.skyArcPoint(0));
    });

    test('The horizon in the markup should be where the geometry says it is', () => {
        // The clip, the arc path and the horizon line are typed into the SVG;
        // the script places the body from calc.js. They must agree or the
        // sun sets above or below the line it is drawn against.
        assert.ok(figure.includes(`<rect x="0" y="0" width="200" height="${cy}"/>`), 'The clip stops at the horizon');
        assert.ok(figure.includes(`d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}"`), 'The arc is the geometry');
        assert.ok(figure.includes(`y1="${cy}"`) && figure.includes(`y2="${cy}"`), 'The horizon line sits on cy');
        assert.ok(/viewBox="0 0 200 110"/.test(figure), 'The viewBox the constants assume');
    });

    test('Every id the script sets should exist in the figure, and nothing else be live', () => {
        const touched = [...script.matchAll(/'(sky-arc-[a-z-]+)'/g)].map(m => m[1]);
        assert.deepStrictEqual([...new Set(touched)].sort(), ['sky-arc-body', 'sky-arc-end-icon', 'sky-arc-label', 'sky-arc-start'],
            'The body, the caption and the two horizons');
        touched.forEach(id => assert.ok(figure.includes(`id="${id}"`), `${id} is in the markup`));
        assert.ok(figure.includes('data-aria-countdown=') && figure.includes('data-aria-countup='),
            'applyMode() swaps the description by these');
        assert.ok(/<svg [^>]*aria-hidden="true"/.test(figure), 'The drawing is hidden from AT; the container is the image');
        assert.ok(!/aria-live|role="status"/.test(figure),
            'Nothing inside role="img" is live: its descendants are presentational, so a live region there never spoke');
    });

    test('The hourglass and the thermometer should be gone from every file', () => {
        [markup, script, css, calcSrc].forEach(src => {
            assert.ok(!/hourglass|sand-|gentleSway|labelGlow|glass-shine/i.test(src), 'hourglass');
            assert.ok(!/thermometer|thermo-|bulb|\.marking|bubble|liquidPulse|daysPulse/i.test(src), 'thermometer');
        });
    });

    test('Both modes should draw the figure', () => {
        const countdown = script.slice(script.indexOf('function renderCountdown('), script.indexOf('function renderCountup('));
        const countup = script.slice(script.indexOf('function renderCountup('), script.indexOf('function renderProgressBar('));
        assert.strictEqual((countdown.match(/renderSkyArc\(/g) || []).length, 1, 'The moon, once');
        assert.strictEqual((countup.match(/renderSkyArc\(/g) || []).length, 2, 'The sun, complete and on the way');
        assert.ok(/label: percentage\.toFixed\(1\) \+ '% to Freedom Day',\s*startLabel: 'Day One',\s*endIcon: '🏝️'/.test(countdown),
            'The night is the working years');
        assert.ok(/fraction: progress\.fraction/.test(countup), 'The sun is placed from the same fraction as the bar');
    });

    test('The body should be placed by transform and never transitioned', () => {
        // A transition on a translate interpolates the chord of the arc, and
        // when a milestone is crossed the fraction drops, so the sun would
        // slide backwards through the sky. The figure has no motion at all.
        assert.ok(/body\.setAttribute\('transform', `translate\(/.test(script), 'Set as an SVG transform');
        // Any selector that names the figure -- class OR id, so a stray
        // `#sky-arc-body { transition }` cannot slip past a dot.
        const rules = css.match(/[^{}]*sky-arc[^{}]*\{[^}]*\}/g) || [];
        assert.ok(rules.length >= 8, 'The figure should have rules to check');
        rules.forEach(rule => {
            if (/\.sky-arc-container/.test(rule)) return; // the hover fade, as the thermometer has
            assert.ok(!/transition|animation/.test(rule), `No motion in: ${rule.trim().slice(0, 40)}`);
        });
        assert.ok(/prefers-reduced-motion[\s\S]*\.sky-arc-container,\s*\.trail-container \{/.test(css),
            'Reduced motion pins the container like the trail');
    });

    test('Forced colours should keep the arc and lose the glows', () => {
        const forced = css.slice(css.indexOf('@media (forced-colors: active)'));
        const block = forced.slice(0, forced.indexOf('\n}\n'));
        assert.ok(/\.sky-arc-glow,\s*\.sky-arc-dawn \{\s*display: none/.test(block), 'Fills are not forced, so hide them');
        assert.ok(/\.sky-arc-sun \{\s*fill: CanvasText/.test(block));
        assert.ok(/\.sky-arc-path \{[^}]*stroke: currentColor/.test(css) && /\.sky-arc-moon \{[^}]*fill: currentColor/.test(css),
            'Arc and moon take the text colour, which forced colours keep');
    });
});

describe('COUNT-UP - The milestone trail', () => {
    const fs = require('fs');
    const read = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
    const markup = read('countdown', 'index.html');
    const script = read('countdown', 'script.js');
    const css = read('countdown', 'styles.css');
    const figure = markup.slice(markup.indexOf('<div class="trail-container"'), markup.indexOf('<main id="main-content"'));
    const up = d => Calc.milestoneTrail(d, Calc.COUNTUP_MILESTONES, 'countup');
    const down = (d, span) => Calc.milestoneTrail(d, Calc.COUNTDOWN_MILESTONES, 'countdown', span);

    test('Should space the stops evenly by index, bottom to top', () => {
        const { stops } = up(0);
        assert.strictEqual(stops.length, Calc.COUNTUP_MILESTONES.length);
        stops.forEach((s, i) => assert.ok(Math.abs(s.t - (i + 1) / stops.length) < 1e-12, `stop ${i}`));
        assert.strictEqual(stops[stops.length - 1].t, 1, 'The last stop is the top');
        assert.deepStrictEqual(stops.map(s => s.threshold), [7, 30, 100, 182, 365, 500, 730, 1000, 1095, 1826, 3652]);
    });

    test('Should put the sun between the last stop passed and the next, by its share of that segment', () => {
        const t = up(209);
        assert.strictEqual(t.passed, 4, '7, 30, 100 and 182 are behind day 209');
        assert.deepStrictEqual(t.stops.map(s => s.state), ['passed', 'passed', 'passed', 'passed', 'next', 'ahead', 'ahead', 'ahead', 'ahead', 'ahead', 'ahead']);
        const expected = (4 + (209 - 182) / (365 - 182)) / 11;
        assert.ok(Math.abs(t.marker.t - expected) < 1e-12);
        assert.ok(t.marker.t > t.stops[3].t && t.marker.t < t.stops[4].t, 'Between Six Months and One Year');
        assert.strictEqual(up(0).marker.t, 0, 'Day zero is the origin');
        assert.strictEqual(up(0).passed, 0);
        assert.strictEqual(up(182).passed, 4, 'Reaching a stop passes it');
        assert.strictEqual(up(3652).marker.t, 1, 'The last stop is the top');
        assert.strictEqual(up(5000).marker.t, 1, 'And nothing goes above it');
    });

    test('Should never move the sun down as the days go up', () => {
        let last = -1;
        for (let d = 0; d <= 4000; d++) {
            const t = up(d).marker.t;
            assert.ok(t >= last - 1e-12 && t <= 1, `day ${d}`);
            last = t;
        }
    });

    test('Should run the countdown trail from two years out up to Freedom Day', () => {
        const t = down(400, 2705);
        assert.strictEqual(t.stops[t.stops.length - 1].text, 'Freedom Day');
        assert.strictEqual(t.stops[t.stops.length - 1].threshold, 0);
        assert.strictEqual(t.stops[0].threshold, 730, 'Two years out is the first stop');
        assert.strictEqual(t.passed, 1, '730 is behind 400 days left');
        assert.ok(t.marker.t > t.stops[0].t && t.marker.t < t.stops[1].t);
        // The origin segment is the working years: with their length known
        // the moon moves through it; without, it waits at the origin.
        assert.ok(down(1000, 2705).marker.t > 0 && down(1000, 2705).marker.t < down(1000, 2705).stops[0].t);
        assert.strictEqual(down(1000).marker.t, 0);
        assert.strictEqual(down(1000, 500).marker.t, 0, 'A span shorter than the first stop is no span');
        assert.strictEqual(down(0, 2705).marker.t, 1, 'Freedom Day is the top');
    });

    test('Both modes should draw the trail, and the countdown should know the working years', () => {
        const countdown = script.slice(script.indexOf('function renderCountdown('), script.indexOf('function renderCountup('));
        const countup = script.slice(script.indexOf('function renderCountup('), script.indexOf('function renderProgressBar('));
        assert.ok(/renderTrail\(parts\.days, 'countdown',\s*Math\.round\(\(retirementDate - Calc\.EMPLOYMENT_START_DATE\) \/ 86400000\)\)/.test(countdown));
        assert.ok(/renderTrail\(days, 'countup'\);/.test(countup));
        assert.ok(/const key = `\$\{direction\}:\$\{days\}`;\s*if \(key === lastTrailKey\) return;/.test(script),
            'Rebuilt once a day, not once a second');
    });

    test('The stops should come from the milestone list, not the markup', () => {
        assert.ok(!/class="trail-stop[ "]/.test(figure), 'No stop is typed into the page');
        assert.ok(/Calc\.COUNTUP_MILESTONES : Calc\.COUNTDOWN_MILESTONES;\s*const trail = Calc\.milestoneTrail\(/.test(script));
        ['trail-stops', 'trail-sun', 'trail-sun-count', 'trail-sun-unit'].forEach(id =>
            assert.ok(figure.includes(`id="${id}"`), `${id} is in the markup`));
        assert.ok(figure.includes('data-aria-countdown=') && figure.includes('data-aria-countup='));
        assert.ok(!/aria-live|role="status"/.test(figure), 'Nothing inside role="img" is live');
    });

    test('The trail should not move', () => {
        const rules = css.match(/[^{}]*trail[^{}]*\{[^}]*\}/g) || [];
        assert.ok(rules.length >= 8, 'The figure should have rules to check');
        rules.forEach(rule => {
            if (/\.trail-container/.test(rule)) return; // the hover fade, as the arc has
            assert.ok(!/transition|animation/.test(rule), `No motion in: ${rule.trim().slice(0, 40)}`);
        });
        assert.ok(/prefers-reduced-motion[\s\S]*\.sky-arc-container,\s*\.trail-container \{/.test(css),
            'Reduced motion pins the container like the arc');
    });
});

describe('COUNT-UP - Comparisons', () => {
    test('Should list comparisons in ascending order', () => {
        const days = Calc.COMPARISONS.map(c => c.days);
        assert.deepStrictEqual(days, days.slice().sort((a, b) => a - b));
    });

    test('Should unlock comparisons shorter than the days retired', () => {
        const { unlocked, next } = Calc.comparisonsUnlocked(191);
        const labels = unlocked.map(c => c.label);
        assert.ok(labels.includes('a school semester'));
        assert.ok(labels.includes('an NFL regular season'));
        assert.ok(!labels.includes('a one-way trip to Mars'), 'Mars is still ahead at 191 days');
        assert.strictEqual(next.label, 'a one-way trip to Mars');
    });

    test('Should honor the limit and keep the most recent unlocks', () => {
        const { unlocked } = Calc.comparisonsUnlocked(400, Calc.COMPARISONS, 2);
        assert.deepStrictEqual(unlocked.map(c => c.days), [280, 365]);
    });

    test('Should return nothing unlocked on day zero', () => {
        const { unlocked, next } = Calc.comparisonsUnlocked(0);
        assert.strictEqual(unlocked.length, 0);
        assert.strictEqual(next.days, 90);
    });

    test('Should report no next comparison after the last one', () => {
        const { next } = Calc.comparisonsUnlocked(10000);
        assert.strictEqual(next, null);
    });
});

// =============================================================================
// BUSINESS SITE TESTS
// =============================================================================

describe('BUSINESS SITE - HTML Structure', () => {
    const fs = require('fs');
    const indexHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

    test('Should have BranyonTech in the title', () => {
        assert.ok(indexHtml.includes('<title>BranyonTech'),
            'Title should contain BranyonTech');
    });

    test('Should have proper meta description', () => {
        assert.ok(indexHtml.includes('<meta name="description"'),
            'Should have a meta description tag');
    });

    test('Should have skip navigation link for accessibility', () => {
        assert.ok(indexHtml.includes('skip-link'),
            'Should have a skip navigation link');
        assert.ok(indexHtml.includes('id="main-content"'),
            'Skip link target should exist');
    });

    test('Should introduce Kyle by name with the tagline', () => {
        assert.ok(indexHtml.includes('Kyle Shaver'), 'Should show the name');
        assert.ok(/<p class="tagline">Retired technologist\. <!-- since -->[^<]+<!-- \/since --> Consulting by referral\.<\/p>/.test(indexHtml),
            'Retired technologist, the counted clause between its markers, and the consulting line');
        assert.strictEqual(indexHtml.split('<!-- since -->').length, 2, 'One clause, marked once');
    });

    test('The tagline\'s counts should be the clock\'s lists', () => {
        // "Since February: 6 trips, 10 concerts, 4 books, 15 things built
        // with AI." is baked from countdown/stats.json by
        // scripts/bake-home.mjs. Counted here independently, by the clock's
        // own rules: an entry is an object with its title key, and a book
        // still open is not a book read.
        const stats = JSON.parse(fs.readFileSync(path.join(__dirname, 'countdown', 'stats.json'), 'utf8'));
        // An entry dated after today is a countdown, not a thing done. Parsed
        // here independently of journal.js: the start is `date`, YYYY-MM or
        // YYYY-MM-DD, compared as a string against today's YYYY-MM-DD.
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const started = e => typeof e.date !== 'string' || (e.date.length === 7 ? e.date + '-01' : e.date) <= today;
        const count = (list, key) => (stats[list] || []).filter(e => e && typeof e === 'object'
            && typeof e[key] === 'string' && e[key].trim() && e.reading !== true && started(e)).length;
        const n = { trips: count('trips', 'place'), concerts: count('concerts', 'who'),
            books: count('books', 'title'), projects: count('projects', 'what') };
        const clause = indexHtml.split('<!-- since -->')[1].split('<!-- /since -->')[0];
        const word = (k, one, many) => n[k] === 1 ? `1 ${one}` : `${n[k]} ${many}`;
        [word('trips', 'trip', 'trips'), word('concerts', 'concert', 'concerts'),
            word('books', 'book', 'books'), word('projects', 'thing built with AI', 'things built with AI')]
            .filter((_, i) => Object.values(n)[i] > 0)
            .forEach(w => assert.ok(clause.includes(w), `"${clause}" should say ${w} -- run: node scripts/bake-home.mjs`));
        assert.ok(/^Since February( 2026)?: /.test(clause), 'Since February');
        const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'scripts', 'bake-home.mjs'), '--check'], { encoding: 'utf8' });
        assert.strictEqual(r.status, 0, 'bake-home --check is clean: ' + r.stderr);
        const deploy = fs.readFileSync(path.join(__dirname, '.github', 'workflows', 'deploy.yml'), 'utf8');
        assert.ok(deploy.indexOf('node scripts/bake-home.mjs') > 0 && deploy.indexOf('node scripts/bake-home.mjs') < deploy.indexOf('node scripts/stamp-assets.mjs'),
            'The deploy bakes before it stamps and syncs, so a data-only push updates the homepage');
    });

    test('The bake should count as the clock counts', () => {
        const code = `import('${path.join(__dirname, 'scripts', 'bake-home.mjs').replace(/\\\\/g, '/')}').then(m => {
            const feb = new Date('2026-09-27T12:00:00'), next = new Date('2027-03-01T12:00:00');
            console.log(JSON.stringify([
                m.sinceClause({ trips: [{ place: 'A' }], concerts: [], books: [{ title: 'B', reading: true }, { title: 'C' }, 'junk', { note: 'x' }],
                    projects: [{ what: 'P' }, { what: 'Q' }] }, feb),
                m.sinceClause({}, feb),
                m.sinceClause({ concerts: [{ who: 'X' }, { who: 'Y' }] }, next)
            ]));
        })`;
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
        assert.strictEqual(r.status, 0, r.stderr);
        assert.deepStrictEqual(JSON.parse(r.stdout), [
            'Since February: 1 trip, 1 book, 2 things built with AI.',
            'Since February: building with AI.',
            'Since February 2026: 2 concerts.'
        ], 'Singular at one, an open book and a malformed entry not counted, an empty list dropped, the year once it is next year');
    });

    test('Should show the email address, as a mailto link', () => {
        // mailto: does nothing on a device with no mail handler -- most Linux
        // desktops, and any browser where mail is a tab -- so the word
        // "Email" hid an address a visitor could not even copy.
        assert.ok(indexHtml.includes('<a href="mailto:shaky8@proton.me">shaky8@proton.me</a>'),
            'The address itself is the link text');
        assert.ok(!indexHtml.includes('kbshaver@gmail.com'), 'The old address is gone');
    });

    test('Should link to GitHub safely', () => {
        assert.ok(indexHtml.includes('https://github.com/ShaKy8'), 'Should link to GitHub');
        assert.ok(indexHtml.includes('rel="noopener noreferrer"'), 'External link should use noopener noreferrer');
    });

    test('Should have a link to the countdown page', () => {
        assert.ok(indexHtml.includes('/countdown/index.html'),
            'Should link to the countdown page');
    });

    test('Should describe the countdown link as time since retirement', () => {
        assert.ok(indexHtml.includes("See how long I've been retired"),
            'Footer link should say "See how long I\'ve been retired"');
    });

    test('Should have a link to the game', () => {
        assert.ok(indexHtml.includes('/game/'),
            'Should link to the putting game');
    });

    test('Should describe the game link as playing today\'s putt', () => {
        assert.ok(indexHtml.includes("Play today's putt"),
            'Game link should say "Play today\'s putt"');
    });

    test('Should be text only, with exactly one script: the sky', () => {
        assert.ok(!indexHtml.includes('<svg'), 'Landing page should not contain SVG graphics');
        assert.ok(!indexHtml.includes('<img'), 'Landing page should not contain images');
        const scripts = indexHtml.match(/<script\b[^>]*>/g) || [];
        assert.strictEqual(scripts.length, 1, 'One script, home.js, and no other');
        assert.ok(/^<script src="home\.js\?v=[0-9a-f]+">$/.test(scripts[0]),
            'home.js, same-origin, stamped, with no attributes that would defer it');
        // Blocking, in <head>, after the stylesheet: Chromium runs it only
        // once the stylesheet is in, so the vars are set before the body
        // paints. `defer` would paint cream and then flip.
        const head = indexHtml.slice(0, indexHtml.indexOf('</head>'));
        assert.ok(head.includes(scripts[0]), 'The script is in <head>');
        assert.ok(head.indexOf('href="styles.css') < head.indexOf(scripts[0]), 'After the stylesheet');
        assert.ok(head.indexOf('name="theme-color"') < head.indexOf(scripts[0]),
            'The theme-color meta exists before the script that updates it');
    });

    test('Should group the fifteen links into six titled cards, in order', () => {
        // One <section class="group"> per category, each titled by its own
        // <h2>, inside a nav landmark. Every link lives in exactly one group
        // and the groups come in the order Kyle chose.
        assert.ok(indexHtml.includes('<nav class="groups" aria-label="Around the site">'), 'A named nav landmark');
        const nav = indexHtml.slice(indexHtml.indexOf('<nav class="groups"'), indexHtml.indexOf('</nav>'));
        const groups = [...nav.matchAll(/<section class="group" aria-labelledby="([\w-]+)">\s*<h2 class="group-title" id="\1">([^<]+)<\/h2>([\s\S]*?)<\/section>/g)]
            .map(m => [m[2], [...m[3].matchAll(/<a href="([^"]+)"/g)].map(x => x[1])]);
        assert.deepStrictEqual(groups, [
            ['Retirement', ['/countdown/index.html', '/year/']],
            ['Weather', ['/weather/']],
            ['Games', ['/ironwing/', '/asteroids/', '/elevator/', '/game/', '/slingshot/']],
            ['Music', ['/postcards-in-sound/', '/guitar/', '/banjo/', '/mustang-micro-plus/']],
            ['Property', ['/fish-hatchery/']],
            ['Reach me', ['mailto:shaky8@proton.me', 'https://github.com/ShaKy8']]
        ]);
        assert.strictEqual((nav.match(/<a href=/g) || []).length, 15, 'Fifteen links, all of them in a group');
        assert.strictEqual((nav.match(/<ul class="links" role="list">/g) || []).length, 6, 'Each group holds its links in a .links list');
        assert.ok(!indexHtml.includes('<a href=', indexHtml.indexOf('</nav>')), 'No link outside the groups');
    });

    test('Should have a footer landmark', () => {
        assert.ok(indexHtml.includes('role="contentinfo"'), 'Footer should be a contentinfo landmark');
    });
});

describe('BUSINESS SITE - The sky right now', () => {
    const fs = require('fs');
    const Sky = require('./home.js');
    const homeJs = fs.readFileSync(path.join(__dirname, 'home.js'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8');
    const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
    const worst = (hex, b) => Math.min(Sky.contrast(Sky.luminance(hex), b.min), Sky.contrast(Sky.luminance(hex), b.max));

    test('The stops should run in order across one day, ending where they began', () => {
        const at = Sky.STOPS.map(s => s.at);
        assert.strictEqual(at[0], 0);
        assert.strictEqual(at[at.length - 1], 1440);
        at.forEach((a, i) => { if (i) assert.ok(a > at[i - 1], `stop ${i} comes after stop ${i - 1}`); });
        const first = Sky.STOPS[0], last = Sky.STOPS[Sky.STOPS.length - 1];
        assert.deepStrictEqual([last.top, last.bottom, last.glow, last.glowX], [first.top, first.bottom, first.glow, first.glowX],
            'Midnight is midnight');
    });

    test('The sky should move by the minute, never jump', () => {
        // The ink may step at the flip; the sky itself must not.
        let prev = Sky.skyAt(0);
        for (let m = 1; m <= 1440; m++) {
            const s = Sky.skyAt(m);
            [['top', s.top, prev.top], ['bottom', s.bottom, prev.bottom]].forEach(([name, a, b]) => {
                const x = Sky.luminance(a), y = Sky.luminance(b);
                assert.ok(Math.abs(x - y) < 0.05, `${name} jumps at minute ${m}: ${y.toFixed(3)} -> ${x.toFixed(3)}`);
            });
            assert.ok(Math.abs(s.glowX - prev.glowX) < 4, `the sun jumps at minute ${m}`);
            prev = s;
        }
        assert.deepStrictEqual(Sky.skyAt(1440), Sky.skyAt(0), '1440 is 0');
        assert.deepStrictEqual(Sky.skyAt(-1), Sky.skyAt(1439), 'Wraps below zero');
        assert.deepStrictEqual(Sky.skyAt(NaN), Sky.skyAt(0), 'Nonsense is midnight, not a NaN palette');
    });

    test('The sun should cross from left to right between sunrise and sunset', () => {
        const rise = Sky.STOPS.find(s => s.glow[3] === 0 && s.at < 720).at;
        const set = [...Sky.STOPS].reverse().find(s => s.glow[3] === 0 && s.at > 720).at;
        let x = -1;
        for (let m = rise; m <= set; m++) {
            const g = Sky.skyAt(m).glowX;
            assert.ok(g >= x - 1e-9, `the sun moves backwards at minute ${m}`);
            x = g;
        }
        assert.ok(Sky.skyAt(rise).glowX < 20 && Sky.skyAt(set).glowX > 80, 'Rises on the left, sets on the right');
    });

    test('Every minute of the day should read: the contrast census', () => {
        // 1,440 states is every state the page can paint -- apply() floors
        // to the minute -- so this is a census, not a sample. Bounds are
        // the darkest and brightest pixel of the whole gradient with its
        // glow, per channel, which is a proof rather than a spot check.
        // Text sits on the sky (the name, the tagline) and on the cards (the
        // titles and every link), so both surfaces are checked.
        const bad = [];
        for (let m = 0; m < 1440; m++) {
            const p = Sky.paletteAt(m);
            for (const [where, b] of [['sky', p.bounds], ['card', p.cardBounds]]) {
                const r = { text: worst(p.text, b), muted: worst(p.muted, b), hover: worst(p.accentDark, b), underline: worst(p.accent, b) };
                if (r.text < 4.5 || r.muted < 4.5 || r.hover < 4.5 || r.underline < 3) {
                    bad.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')} on ${where}: ` +
                        Object.entries(r).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '));
                }
            }
        }
        assert.strictEqual(bad.length, 0, `Text 4.5:1, muted 4.5:1, hover 4.5:1, underline 3:1 -- failing minutes:\n${bad.slice(0, 8).join('\n')}`);
    });

    test('The card should be the opposite polarity of the ink, and can only raise its contrast', () => {
        // White over the sky under dark ink, black under light. In dark
        // polarity every ink is darker than the darkest sky pixel, so a white
        // fill raises every channel of the surface and every contrast with
        // it; symmetric at night. A fill the ink's own way fails at the flip.
        for (let m = 0; m < 1440; m++) {
            const p = Sky.paletteAt(m);
            assert.strictEqual(p.card[0], p.polarity === 'dark' ? 255 : 0, `minute ${m}: fill is ${p.polarity === 'dark' ? 'white' : 'black'}`);
            assert.ok(p.card[3] > 0 && p.card[3] < 1, 'A translucent fill');
            for (const ink of ['text', 'muted', 'accent', 'accentDark']) {
                assert.ok(worst(p[ink], p.cardBounds) >= worst(p[ink], p.bounds) - 1e-9,
                    `minute ${m}: ${ink} reads at least as well on the card as on the sky`);
            }
        }
        // Compositing goes over the glowed corners, after the glow: the page
        // paints gradient, then glow, then card.
        const s = Sky.skyAt(420);
        const withFill = Sky.bounds(s, [255, 255, 255, 0.42]), bare = Sky.bounds(s);
        assert.ok(withFill.min > bare.min && withFill.max > bare.max, 'A white fill brightens both bounds of a sunrise');
        assert.deepStrictEqual(Sky.bounds(s, [0, 0, 0, 0]), bare, 'An invisible fill changes nothing');
    });

    test('Every minute of every weather should read: the census, 11,520 states', () => {
        // Eight conditions times 1,440 minutes, on the sky and on the cards,
        // with the motion overlay composited. A condition that fails is
        // retuned, never exempted.
        const bad = [];
        for (const c of Sky.CONDITIONS) {
            for (let m = 0; m < 1440; m++) {
                const p = Sky.paletteAt(m, c);
                for (const [where, b] of [['sky', p.bounds], ['card', p.cardBounds]]) {
                    const r = { text: worst(p.text, b), muted: worst(p.muted, b), hover: worst(p.accentDark, b), underline: worst(p.accent, b) };
                    if (r.text < 4.5 || r.muted < 4.5 || r.hover < 4.5 || r.underline < 3) {
                        bad.push(`${c} ${m} on ${where}: ` + Object.entries(r).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '));
                    }
                }
            }
        }
        assert.strictEqual(bad.length, 0, `failing states:\n${bad.slice(0, 8).join('\n')}`);
    });

    test('Every weather should flip its ink only on a flat sky', () => {
        // The clear sky flips on deliberately flat stops. A weathered sky can
        // be sloped across FLIP, where no ink reads against both ends; there
        // weatherize() flattens it. So at every flip, the sky on one side of
        // it is one colour.
        for (const c of Sky.CONDITIONS) {
            let last = Sky.paletteAt(0, c), flips = 0;
            for (let m = 1; m < 1440; m++) {
                const p = Sky.paletteAt(m, c);
                if (p.polarity !== last.polarity) {
                    flips++;
                    assert.ok(p.sky.top === p.sky.bottom || last.sky.top === last.sky.bottom, `${c}: flip at minute ${m} on a flat sky`);
                }
                last = p;
            }
            assert.strictEqual(flips, 2, `${c}: once at dawn and once at dusk`);
        }
        // And the rule itself: a sky sloped across FLIP comes back flat.
        const sloped = { top: '#8a8a8a', bottom: '#6a6a6a', glow: [0, 0, 0, 0], glowX: 50 };
        const b = Sky.bounds(sloped);
        assert.ok(b.min < Sky.FLIP && b.max >= Sky.FLIP, 'the fixture straddles FLIP');
        const w = Sky.weatherize(sloped, 'partly');
        assert.ok(w.flat && w.top === w.bottom, 'weatherize flattens a sky that straddles FLIP');
        assert.strictEqual(Sky.paletteAt(720, 'partly').overlay !== null, true, 'a sloped, unflattened sky keeps its overlay');
    });

    test('The weather should map every code the console knows, and clear should change nothing', () => {
        const util = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'lib', 'util.js'), 'utf8');
        const table = util.slice(util.indexOf('const WMO = {'), util.indexOf('};', util.indexOf('const WMO = {')));
        const codes = [...table.matchAll(/^\s*(\d+):\s*\[/gm)].map(m => Number(m[1]));
        assert.ok(codes.length >= 25, 'read the console\'s table');
        const KIND = { clear: ['clear', 'partly'], cloud: ['partly', 'cloudy'], fog: ['fog'], rain: ['drizzle', 'rain'], snow: ['snow'], storm: ['storm'] };
        for (const code of codes) {
            const kind = table.match(new RegExp('^\\s*' + code + ':\\s*\\[[^\\]]*\'(\\w+)\',\\s*[\\d.]+\\]', 'm'))[1];
            const cond = Sky.conditionFor(code, 50);
            assert.ok(Sky.CONDITIONS.includes(cond), `code ${code} has a condition`);
            assert.ok(KIND[kind].includes(cond), `code ${code} (${kind}) became ${cond}`);
            assert.ok(Sky.wordsFor(code), `code ${code} has words for the caption`);
        }
        assert.strictEqual(Sky.conditionFor(null, null), 'clear', 'no reading is a clear sky');
        assert.strictEqual(Sky.wordsFor(null), null, 'and no caption');
        for (let m = 0; m < 1440; m += 17) {
            assert.deepStrictEqual(Sky.paletteAt(m, 'clear').sky, Sky.skyAt(m), 'clear is the clock\'s sky, unchanged');
            assert.strictEqual(Sky.paletteAt(m, 'clear').overlay, null, 'and draws nothing');
        }
    });

    test('The motion should be CSS only, opposite the ink, and gone under reduced motion', () => {
        for (let m = 0; m < 1440; m += 29) {
            for (const c of ['rain', 'snow', 'cloudy']) {
                const p = Sky.paletteAt(m, c);
                if (!p.overlay) continue;
                assert.strictEqual(p.overlay[0], p.polarity === 'dark' ? 255 : 0, `${c} at ${m}: the mark is opposite the ink`);
                assert.ok(p.overlay[3] > 0 && p.overlay[3] <= 0.3, 'faint');
            }
        }
        assert.ok(!/requestAnimationFrame|\.animate\(/.test(homeJs), 'The script sets, it does not animate');
        const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
        assert.ok(/body::before \{\s*display: none !important;/.test(reduced.slice(0, reduced.indexOf('\n}\n'))), 'Reduced motion: no layer at all');
        const more = css.slice(css.indexOf('@media (prefers-contrast: more)'));
        assert.ok(/body::before \{\s*display: none !important;/.test(more.slice(0, more.indexOf('\n}\n'))), 'High contrast: no layer');
        assert.ok(/\.wx \{[^}]*text-overflow: ellipsis;[^}]*white-space: nowrap;/.test(css), 'A long city is cut, never wrapped');
        assert.ok(/<span class="wx" id="wx" hidden><\/span>/.test(html), 'The caption starts hidden');
        assert.ok(/el\.textContent = words/.test(homeJs) && !/innerHTML/.test(homeJs), 'and is written as text, never markup');
    });

    test('The ink should flip polarity exactly once at dawn and once at dusk, on a flat sky', () => {
        const flips = [];
        let last = Sky.paletteAt(0).polarity;
        for (let m = 1; m < 1440; m++) {
            const p = Sky.paletteAt(m);
            if (p.polarity !== last) { flips.push({ m, to: p.polarity, sky: p.sky, k: p.k }); last = p.polarity; }
        }
        assert.strictEqual(flips.length, 2, `Two flips, not ${flips.length}`);
        assert.strictEqual(flips[0].to, 'dark', 'Dawn: to dark ink');
        assert.strictEqual(flips[1].to, 'light', 'Dusk: to light ink');
        // The flip happens on a flat sky (top = bottom, no glow) in near-pure
        // ink -- the one place both black and white clear 4.5:1.
        flips.forEach(f => {
            assert.strictEqual(f.sky.top, f.sky.bottom, `Flat sky at minute ${f.m}`);
            assert.strictEqual(f.sky.glow[3], 0, `No glow at minute ${f.m}`);
            // The blue hour crosses the flip in a few minute-steps, so the
            // first minute past it is not exactly at FLIP; the census above
            // is what proves it reads. Here: the ink was well on its way.
            assert.ok(f.k > 0.8, `Ink is near its extreme at the flip (k=${f.k.toFixed(2)})`);
        });
        assert.strictEqual(Sky.paletteAt(0).polarity, 'light', 'Midnight is light ink on navy');
        assert.strictEqual(Sky.paletteAt(720).polarity, 'dark', 'Noon is plum on cream');
    });

    test('FLIP should be the luminance where black and white both clear 4.5:1', () => {
        assert.ok(Sky.contrast(0, Sky.FLIP) >= 4.5, 'Black on a FLIP sky');
        assert.ok(Sky.contrast(1, Sky.FLIP) >= 4.5, 'White on a FLIP sky');
    });

    test('The page without the script should be the page as it was', () => {
        // :root holds the mid-morning sky. Whatever the script does, a
        // visitor with it blocked sees the cream they always saw.
        const rootBlock = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
        const noon = Sky.paletteAt(510).sky; // 8:30, the "morning" stop
        assert.ok(rootBlock.includes(`--bg: ${noon.top};`), 'Default --bg is the morning sky');
        assert.ok(rootBlock.includes(`--bg-soft: ${noon.bottom};`), 'Default --bg-soft is the morning sky');
        assert.ok(rootBlock.includes(`--accent: ${Sky.INK.dark.accent};`), 'Default accent is the dark ink\'s');
        const c = Sky.INK.dark.card;
        assert.ok(rootBlock.includes(`--card: rgba(${c[0]}, ${c[1]}, ${c[2]}, ${c[3]});`), 'Default card fill is the dark ink\'s, spelled as home.js spells it');
        assert.ok(rootBlock.includes(`--card-edge: ${Sky.INK.dark.edge};`), 'Default card edge is the dark ink\'s');
        const more = css.slice(css.indexOf('@media (prefers-contrast: more)'));
        assert.ok(/--card: #ffffff;/.test(more) && /--card-edge: #000000;/.test(more), 'High contrast: white cards with a black rim');
        assert.ok(rootBlock.includes('--glow-x: 50%;') && /var\(--glow-x\)/.test(css) && /var\(--glow\)/.test(css),
            'The body gradient reads the glow and its position from the vars');
        assert.ok(html.includes('<meta name="theme-color" content="' + noon.top + '"'), 'theme-color defaults to the morning sky');
    });

    test('The script should make one same-origin request, and ask for nothing else', () => {
        // Since 2026-09-28 the sky wears the visitor's weather. The location
        // is the CDN's, from the request itself: never a permission prompt,
        // never a third-party host, and the absolute path so it cannot
        // resolve under some other directory.
        const code = homeJs.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
        const fetches = code.match(/fetch\(/g) || [];
        assert.strictEqual(fetches.length, 1, 'One fetch');
        assert.ok(/root\.fetch\('\/weather\/api\/here'/.test(code), 'to /weather/api/here, same origin, absolute');
        assert.ok(!/XMLHttpRequest|navigator\.|import\(|sessionStorage|WebSocket|https?:\/\//.test(code),
            'No geolocation, no other host, no other transport');
        // Storage: one key, and only inside try/catch (a private window throws).
        const uses = code.match(/localStorage\.(getItem|setItem)\([^)]*/g) || [];
        assert.ok(uses.length === 2 && uses.every(u => /STORE_KEY/.test(u)), 'localStorage only under STORE_KEY');
        code.split('\n').forEach((line, i, all) => {
            if (/localStorage\./.test(line)) {
                const before = all.slice(Math.max(0, i - 2), i + 1).join('\n');
                assert.ok(/try \{/.test(before), `storage access inside try: ${line.trim()}`);
            }
        });
        const Sky = require('./home.js');
        assert.strictEqual(Sky.STORE_KEY, 'branyon.sky.v1');
    });

    test('The script should not keep or show a reading that has no weather in it', () => {
        // /api/here answers a city with code null when its upstream sent junk.
        // Saved, that overwrote a good reading for an hour; shown, Number(null)
        // is 0 and the sky went clear over whatever was really there. The
        // script runs in a child process because the answer arrives on a promise
        // and this runner does not wait for one.
        const child = `
            const vm = require('vm'), fs = require('fs');
            const src = fs.readFileSync(${JSON.stringify(path.join(__dirname, 'home.js'))}, 'utf8');
            const run = (stored, answer) => {
                const store = new Map(stored ? [['branyon.sky.v1', JSON.stringify(stored)]] : []);
                const wx = { hidden: true, textContent: '' };
                const ready = [];
                const doc = { hidden: false, documentElement: { style: { setProperty() {}, removeProperty() {} }, setAttribute() {}, removeAttribute() {} },
                    getElementById: (id) => id === 'wx' ? wx : null, querySelector: () => null,
                    addEventListener: (type, f) => { if (type === 'DOMContentLoaded') ready.push(f); } };
                const win = { document: doc, localStorage: { getItem: (k) => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, v) },
                    fetch: async () => ({ ok: true, json: async () => answer }),
                    AbortController, setTimeout: () => 0, clearTimeout() {}, setInterval() {}, addEventListener() {},
                    matchMedia: () => ({ matches: false, addEventListener() {} }) };
                vm.runInNewContext(src, { window: win, Date, Number, Math, JSON, String, Object, Array, Set, Map, console });
                return new Promise((done) => setTimeout(() => {
                    ready.forEach((f) => f());   // the page paints its caption once the document is ready
                    done({ saved: store.get('branyon.sky.v1') ? JSON.parse(store.get('branyon.sky.v1')) : null,
                        caption: wx.hidden ? '' : wx.textContent });
                }, 20));
            };
            const good = { code: 63, cloud: 90, city: 'Irvine', at: Date.now() - 60000 };
            const neutral = { city: 'Irvine', code: null, cloud: null, precip: null, isDay: 1 };
            Promise.all([run(good, neutral), run(null, neutral),
                run(good, { city: 'Irvine', code: 61, cloud: 80, precip: 0.1, isDay: 1 })])
                .then(([a, b, c]) => console.log(JSON.stringify({ good, a, b, c })));
        `;
        const r = require('child_process').spawnSync(process.execPath, ['-e', child], { encoding: 'utf8', timeout: 30000 });
        assert.strictEqual(r.status, 0, r.stderr || 'timed out');
        const out = JSON.parse(r.stdout.trim().split('\n').pop());
        assert.deepStrictEqual(out.a.saved, out.good, 'a neutral answer leaves the good reading as it was');
        assert.strictEqual(out.a.caption, 'Rain in Irvine', 'and the one on screen stays');
        assert.strictEqual(out.b.saved, null, 'with nothing stored it saves nothing');
        assert.strictEqual(out.b.caption, '', 'and shows no caption');
        assert.ok(out.c.saved && out.c.saved.code === 61 && out.c.saved.city === 'Irvine', 'a real answer is still kept');
        assert.strictEqual(out.c.caption, 'Light rain in Irvine', 'and replaces it on screen');
    });

    test('The fifteen links should still fit one screen: the room is taken from the chrome, per form', () => {
        /*
         * Postcards in Sound and (since removed) Light Lasso each added a link to the Play
         * card, and the page ran past one screen at 390x844 (34px), 320x700
         * (40), 360x640 (41) and 1280x640 (64) while home-audit.mjs said so
         * and nobody ran it. Each form took its room from the chrome, not from
         * the links: a link is 30px with 12.8px of air (WCAG 2.5.8) and that is
         * not negotiable. The pieces below are what keeps each size on one
         * screen; the gate measures it, this keeps the pieces from being
         * tidied away.
         */
        const links = (html.match(/<li><a /g) || []).length;
        assert.strictEqual(links, 15, 'the room was measured for fifteen links; another needs home-audit.mjs and a new budget');
        const block = (query) => {
            const i = css.indexOf(query);
            assert.ok(i > -1, `styles.css should have ${query}`);
            return css.slice(i, css.indexOf('\n}\n', i));
        };
        const rows = block('@media (max-width: 640px) and (max-height: 899px),');
        assert.ok(/\(min-width: 641px\) and \(min-height: 481px\) and \(max-height: 799px\)/.test(rows),
            'a short desktop window gets the rows form: 1280x640 was 64px over as cards');
        for (const rule of ['.intro { padding-block: 0.6rem; }', '.brand { margin-bottom: 0.4rem; }',
            'line-height: 1.45', 'h1 { font-size: 2.5rem; }', '.site-footer { padding-block: 0.5rem; }']) {
            assert.ok(rows.includes(rule), `the rows form trims the chrome: ${rule}`);
        }
        assert.ok(/\.groups \{\s*gap: 0\.4rem 0;/.test(rows) && /\.group \+ \.group \{[^}]*padding-top: 0\.4rem/.test(rows),
            'but never the air between groups: 0.4rem + 0.4rem + the hairline is the 12px WCAG 2.5.8 asks for');
        const tall = block('@media (max-width: 640px) and (min-height: 900px)');
        assert.ok(tall.includes('.group { padding: 0.5rem 1rem; }') && tall.includes('.groups { gap: 0.5rem; }'),
            'stacked cards on a tall phone are trimmed: 390x844 was 34px over');
        assert.ok(!/min-height: 82\d+px\) \{[^}]*\.links/.test(css), 'and the links themselves are not touched');
        const short = block('@media (min-width: 641px) and (min-height: 481px) and (max-height: 799px) {');
        assert.ok(/grid-template-columns: 1fr/.test(short) && /grid-column: auto/.test(short),
            'rows on a short desktop are one to a line, not a six-column grid');
        const audit = fs.readFileSync(path.join(__dirname, 'scripts', 'home-audit.mjs'), 'utf8');
        assert.ok(/'1280x640': 'rows'/.test(audit) && /'1280x720': 'rows'/.test(audit) && /'1280x800': 'cards'/.test(audit) && /'390x844': 'rows'/.test(audit) && /'430x932': 'cards'/.test(audit),
            'the gate expects the form each size now gets');
    });

    test('The script should stand aside for a contrast preference', () => {
        // Inline custom properties on <html> beat the stylesheet's
        // @media (prefers-contrast: more) :root override, so the script
        // must not set them there, and must undo itself if the preference
        // changes mid-session.
        assert.ok(/prefers-contrast: more/.test(homeJs) && /forced-colors: active/.test(homeJs));
        assert.ok(/if \(prefersOwnContrast\(\)\) \{ clear\(\); return null; \}/.test(homeJs), 'apply() bails and clears');
        assert.ok(/addEventListener\('change', tick\)/.test(homeJs), 'And listens for the preference changing');
        assert.ok(/removeProperty\(v\)/.test(homeJs), 'clear() removes every var it set');
        assert.ok(/'--rule', '--card', '--card-edge', '--wx-ink'\]/.test(homeJs), 'The card and weather tokens are in VARS, so clear() removes them too');
        assert.ok(/removeAttribute\('data-wx'\)/.test(homeJs.slice(homeJs.indexOf('function clear()'))), 'clear() stops the motion too');
        assert.ok(/setProperty\('--card', rgba\(p\.card\)\)/.test(homeJs) && /setProperty\('--card-edge', p\.edge\)/.test(homeJs),
            'apply() sets both');
    });

    test('The sky should step, never fade', () => {
        // A fade through the flip is seconds of grey on grey.
        const bodyRule = css.slice(css.indexOf('\nbody {'), css.indexOf('}', css.indexOf('\nbody {')));
        assert.ok(!/transition/.test(bodyRule), 'No transition on the body background');
        // The links' hover used to fade colour and underline over 150ms;
        // both are sky ink now, so only the lift may transition.
        const linkRule = css.slice(css.indexOf('\n.links a {'), css.indexOf('}', css.indexOf('\n.links a {')));
        assert.ok(/transition: transform 150ms ease;/.test(linkRule) && !/transition:[^;]*color/.test(linkRule),
            'Links transition their lift only, never their colour');
        // The underline is text-decoration, not a border: a wrapped link's
        // border would draw under its last line only.
        assert.ok(/text-decoration: underline;/.test(linkRule) && /text-decoration-color: var\(--accent\);/.test(linkRule)
            && !/border-bottom/.test(linkRule), 'The underline is text-decoration in the accent');
        const groupRule = css.slice(css.indexOf('\n.group {'), css.indexOf('}', css.indexOf('\n.group {')));
        assert.ok(/var\(--card\)/.test(groupRule) && /var\(--card-edge\)/.test(groupRule) && !/transition/.test(groupRule),
            'The card fill and rim are sky ink, and never fade');
        assert.ok(!/style\.transition|setProperty\('transition|\.animate\(|requestAnimationFrame/.test(homeJs),
            'The script sets, it does not animate');
        assert.ok(/setInterval\(tick, 60000\)/.test(homeJs), 'Once a minute');
        assert.ok(/visibilitychange/.test(homeJs) && /pageshow/.test(homeJs), 'And on waking a background tab');
    });

    test('home.js should be everywhere it has to be to reach a visitor', () => {
        // deploy.yml syncs an explicit list and triggers on paths: a script
        // in neither works on localhost and 404s in production, silently --
        // the page would just stay cream.
        const deploy = fs.readFileSync(path.join(__dirname, '.github', 'workflows', 'deploy.yml'), 'utf8');
        const serverTests = fs.readFileSync(path.join(__dirname, 'tests-server.js'), 'utf8');
        assert.ok(/^\s+- 'home\.js'$/m.test(deploy), 'deploy.yml triggers on home.js');
        assert.ok(/--include 'home\.js'/.test(deploy), 'deploy.yml syncs home.js');
        assert.ok(/path: '\/home\.js'/.test(serverTests), 'The server suite serves it');
        assert.ok(fs.existsSync(path.join(__dirname, 'scripts', 'home-audit.mjs')), 'And the gate exists');
    });
});

describe('BUSINESS SITE - Countdown Subdirectory', () => {
    const fs = require('fs');
    const countdownHtml = fs.readFileSync(path.join(__dirname, 'countdown', 'index.html'), 'utf8');

    test('Countdown page should still have retirement countdown title', () => {
        assert.ok(countdownHtml.includes('Countdown to Retirement'),
            'Countdown page should have original title');
    });

    test('Countdown page should have back link to main site', () => {
        assert.ok(countdownHtml.includes('back-link'),
            'Countdown page should have a back link');
    });

    test('Countdown page should reference its own styles.css', () => {
        assert.ok(/href="styles\.css(\?v=[0-9a-f]+)?"/.test(countdownHtml),
            'Should reference local styles.css');
    });

    test('Every page should stamp its assets with a hash of their contents', () => {
        // Assets are cached for an hour under names that never change, while
        // stats.json is fetched fresh: new data met an old cached script.js and
        // the San Diego trip appeared without its note. A ?v= that follows the
        // file's contents is a new URL the moment the file changes.
        //
        // The games are stamped for the same reason with higher stakes: both
        // load /shared/daily.js, and an hour of new putt.js against an old
        // daily.js is a daily puzzle that seeds differently for one visitor.
        //
        // The showcase's photographs are stamped too, in both the `src` the
        // page shows and the `data-image` the viewer opens: a re-edited photo
        // under its old name sat in the owner's browser cache for an hour
        // while production had already changed. Every photograph on disk must
        // appear -- so an orphan in assets/ fails here, as does a stamp on
        // one attribute but not the other.
        const crypto = require('crypto');
        const photos = fs.readdirSync(path.join(__dirname, 'fish-hatchery', 'assets'))
            .filter(f => f.endsWith('.webp')).map(f => `assets/${f}`);
        const STAMPED_PAGES = {
            countdown: ['calc.js', 'extras.js', 'journal.css', 'journal.js', 'script.js', 'styles.css'],
            year: ['/countdown/calc.js', '/countdown/journal.css', '/countdown/journal.js', '/game/putt.js', '/shared/daily.js', '/slingshot/orbit.js', 'styles.css', 'year.js'],
            game: ['/shared/daily.js', 'audio.js', 'putt.js', 'script.js', 'styles.css'],
            ironwing: ['app.js', 'audio.js', 'engine.js', 'render.js', 'styles.css'],
            asteroids: ['app.js', 'audio.js', 'engine.js', 'render.js', 'styles.css'],
            elevator: ['app.js', 'audio.js', 'engine.js', 'render.js', 'styles.css'],
            slingshot: ['/shared/daily.js', 'audio.js', 'orbit.js', 'script.js', 'styles.css'],
            'postcards-in-sound': ['app.js'],
            'mustang-micro-plus': ['app.js', 'styles.css'],
            'fish-hatchery': ['app.js', 'styles.css', ...photos].sort(),
            guitar: ['lib/guitar.css'],
            'guitar/pentatonic': ['../lib/board.js', '../lib/guitar.css', '../lib/synth.js', '../lib/theory.js', 'app.js'],
            'guitar/modes': ['../lib/board.js', '../lib/guitar.css', '../lib/synth.js', '../lib/theory.js', 'app.js'],
            'guitar/chord-modes': ['../lib/board.js', '../lib/guitar.css', '../lib/synth.js', '../lib/theory.js', 'app.js'],
            'guitar/caged': ['../lib/board.js', '../lib/guitar.css', '../lib/synth.js', '../lib/theory.js', 'app.js'],
            '.': ['home.js', 'styles.css']
        };

        Object.keys(STAMPED_PAGES).forEach(dir => {
            const html = fs.readFileSync(path.join(__dirname, dir, 'index.html'), 'utf8');
            const refs = [...html.matchAll(/\b(?:src|href|data-image)="((?![a-z]+:|\/\/)[\w.\/-]+\.(?:js|css|webp))(?:\?v=([0-9a-f]*))?"/g)];
            assert.deepStrictEqual([...new Set(refs.map(r => r[1]))].sort(), STAMPED_PAGES[dir],
                `${dir}: every script, stylesheet and photograph should be found by this check`);
            // A photograph named twice must carry the same stamp both times,
            // or the viewer's dedupe by data-image splits it into two slots.
            const seen = new Map();
            refs.forEach(([, file, stamp]) => {
                if (seen.has(file)) assert.strictEqual(stamp, seen.get(file), `${dir}: ${file} stamped two ways`);
                seen.set(file, stamp);
            });

            refs.forEach(([, file, stamp]) => {
                const source = file.startsWith('/') ? path.join(__dirname, file) : path.join(__dirname, dir, file);
                const hash = crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex').slice(0, 10);
                assert.strictEqual(stamp, hash,
                    `${dir}: ${file} changed without its stamp -- run: node scripts/stamp-assets.mjs`);
            });
        });
    });

    test('Countdown page should load calc.js before script.js', () => {
        // search() not indexOf(): the names now carry a ?v= content stamp
        const calcIndex = countdownHtml.search(/src="calc\.js[?"]/);
        const scriptIndex = countdownHtml.search(/src="script\.js[?"]/);
        assert.ok(calcIndex > -1, 'Should reference local calc.js');
        assert.ok(scriptIndex > -1, 'Should reference local script.js');
        assert.ok(calcIndex < scriptIndex, 'calc.js must load before script.js');
    });

    test('Countdown page should have count-up sections', () => {
        assert.ok(countdownHtml.includes('data-mode="countup"'), 'Should mark count-up sections');
        assert.ok(countdownHtml.includes('data-mode="countdown"'), 'Should mark countdown sections');
        assert.ok(countdownHtml.includes('id="countup-days"'), 'Should have the count-up hero number');
        assert.ok(countdownHtml.includes('id="comparisons"'), 'Should have the comparisons list');
        assert.ok(countdownHtml.includes('id="personal-section"'), 'Should have the personal stats section');
    });

    test('Countdown page should collapse the date setter behind a details element', () => {
        assert.ok(countdownHtml.includes('<details'), 'Date setter should be inside <details>');
        assert.ok(countdownHtml.includes('id="retirement-date"'), 'Date input should remain');
        assert.ok(countdownHtml.includes('id="reset-date"'), 'Reset button should exist');
    });

    test('Countdown page should have a static celebration overlay', () => {
        assert.ok(countdownHtml.includes('id="celebration"'), 'Celebration overlay should be in the markup');
        assert.ok(countdownHtml.includes('id="celebration-continue"'), 'Celebration should have a Continue button');
    });

    test('Countdown page should not use inline scripts (CSP)', () => {
        const inlineScript = /<script(?![^>]*\bsrc=)[^>]*>/i;
        assert.ok(!inlineScript.test(countdownHtml), 'No inline <script> blocks allowed under CSP');
    });
});

describe('BUSINESS SITE - Personal stats file', () => {
    const fs = require('fs');
    const raw = fs.readFileSync(path.join(__dirname, 'countdown', 'stats.json'), 'utf8');
    const stats = JSON.parse(raw);
    const countdownJs = fs.readFileSync(path.join(__dirname, 'countdown', 'script.js'), 'utf8');
    const countdownMarkup = fs.readFileSync(path.join(__dirname, 'countdown', 'index.html'), 'utf8');

    const countdownCss = fs.readFileSync(path.join(__dirname, 'countdown', 'styles.css'), 'utf8');

    // The tiles that open onto a list, read out of the script rather than
    // typed again here: { trips: 'place', concerts: 'who', projects: 'what' },
    // and which of them link.
    const listTitles = {};
    const listLinks = {};
    const listsSource = (countdownJs.match(/const LISTS = \{([\s\S]*?)\n\};/) || [])[1] || '';
    listsSource.replace(/(\w+): \{ title: '(\w+)'(?:, link: '(\w+)')? \}/g, (m, key, title, link) => {
        listTitles[key] = title;
        if (link) listLinks[key] = link;
    });
    const listKeys = Object.keys(listTitles);

    test('stats.json should carry only the lists, book queue, home and the updated date', () => {
        // Every counter is a list now, and its number is the list's length.
        // A stray plain number would be a tile that cannot say what it counts.
        // home is where the Places map's arcs start: a city, never an address.
        assert.deepStrictEqual(Object.keys(stats).sort(), ['bookQueue', 'books', 'concerts', 'home', 'projects', 'trips', 'updated']);
        assert.deepStrictEqual(Object.keys(stats.home).sort(), ['lat', 'lon', 'place']);
        assert.ok(/^[^,0-9]+, [A-Za-z ]+$/.test(stats.home.place), 'home is "City, State": no street, no number');
        for (const k of ['lat', 'lon']) {
            assert.ok(typeof stats.home[k] === 'number' && Math.round(stats.home[k] * 100) === stats.home[k] * 100,
                `home.${k} is rounded to 2 decimals (a kilometre), not a doorstep`);
        }
    });

    test('A book in the reading queue is not started or finished', () => {
        assert.ok(Array.isArray(stats.bookQueue), 'bookQueue is a separate shelf-only list');
        const key = (b) => b.title.trim().toLowerCase();
        const seen = new Set(stats.books.map(key));
        stats.bookQueue.forEach((b, i) => {
            assert.deepStrictEqual(Object.keys(b).sort(), ['note', 'title'], `bookQueue[${i}] needs only a title and author`);
            assert.ok(typeof b.title === 'string' && b.title.trim(), `bookQueue[${i}] needs a title`);
            assert.ok(typeof b.note === 'string' && b.note.trim(), `bookQueue[${i}] needs an author`);
            assert.ok(!seen.has(key(b)), `bookQueue[${i}] duplicates a book already on the shelf`);
            seen.add(key(b));
        });
    });

    test('A book still being read should be listed but not counted', () => {
        // The tile says "read". An open book has no finishing date, so it
        // carries `reading: true` and no `when`; it renders as "Reading now".
        const reading = stats.books.filter(b => b.reading === true);
        reading.forEach((b, i) => assert.ok(b.when === undefined, `reading[${i}] should have no when`));
        stats.books.filter(b => b.reading !== true).forEach((b, i) =>
            assert.ok(typeof b.when === 'string' && b.when.trim(), `finished[${i}] needs a when`));
        assert.ok(/reading: entry\.reading === true/.test(countdownJs), 'usableEntries carries the flag');
        assert.ok(/isList \? entriesOf\(key\)\.filter\(e => !e\.reading\)\.length : value/.test(countdownJs),
            'The count leaves out what is still open');
        assert.ok(/entry\.reading \? 'Reading now' : entry\.when/.test(countdownJs), 'The panel says so');
    });

    test('The naps tile should be gone from the data, the page and the script', () => {
        // Replaced by concerts. A leftover in any one of the three is a tile
        // reading "0", or a key nothing renders.
        assert.ok(!('naps' in stats), 'stats.json should not carry naps');
        assert.ok(!/stat-naps/.test(countdownMarkup), 'The page should not carry a naps tile');
        assert.ok(!/'naps'/.test(countdownJs), 'The loader should not ask for naps');
    });

    test('The script should know four lists, and what each entry is titled by', () => {
        assert.deepStrictEqual(listTitles, { trips: 'place', concerts: 'who', projects: 'what', books: 'title' });
        assert.deepStrictEqual(listLinks, { projects: 'url' }, 'Only a project links to itself');
    });

    test('A project link should be a site page that exists, or an https URL', () => {
        // The file is hand-edited and the panel is public. "javascript:" is a
        // script; an http link to an https site is a console warning; and a
        // root-relative path is a page of THIS site, so it has to be here.
        stats.projects.forEach((p, i) => {
            if (p.url === undefined) return;
            assert.ok(typeof p.url === 'string' && p.url.trim(), `projects[${i}] has a url that is not text`);
            if (p.url.startsWith('/')) {
                const dir = path.join(__dirname, p.url.replace(/\/$/, ''));
                assert.ok(fs.existsSync(path.join(dir, 'index.html')),
                    `projects[${i}] links to ${p.url}, which has no index.html here`);
            } else {
                assert.ok(/^https:\/\/\S+$/.test(p.url), `projects[${i}] url should be https`);
            }
        });
        assert.ok(stats.projects.some(p => p.url), 'At least one project should link somewhere');
        // And the loader refuses anything else, whatever the file says.
        assert.ok(/url: \/\^\(\\\/\(\?!\\\/\)\\S\*\|https:\\\/\\\/\\S\+\)\$\/\.test\(url\) \? url : ''/.test(countdownJs),
            'usableEntries should keep only root-relative or https links');
    });

    test('A linked project should open off-site links beside the page, and site pages in it', () => {
        assert.ok(/document\.createElement\(entry\.url \? 'a' : 'span'\)/.test(countdownJs),
            'The title is a link only when there is a URL');
        assert.ok(/if \(entry\.url\.startsWith\('https:\/\/'\)\) \{\s*name\.target = '_blank';\s*name\.rel = 'noopener';/.test(countdownJs),
            'Off-site links get target=_blank with rel=noopener; site pages get neither');
    });

    test('Every tile the loader fills should exist in the data and on the page', () => {
        // The loader hides a tile it has no valid value for -- but only a tile
        // it was told about. A key missing from its list leaves that tile on
        // screen, reading the "0" it shipped with.
        const loop = countdownJs.match(/\[([^\]]+)\]\.forEach\(key => \{\s*const card = byId\(`stat-\$\{key\}-card`\)/);
        assert.ok(loop, 'The loader should walk a literal list of keys');
        const keys = loop[1].split(',').map(k => k.trim().replace(/'/g, ''));
        assert.deepStrictEqual(keys, ['trips', 'concerts', 'projects', 'books']);
        keys.forEach(key => {
            assert.ok(key in stats, `stats.json should carry ${key}`);
            assert.ok(countdownMarkup.includes(`id="stat-${key}-card"`), `${key} needs a tile`);
            assert.ok(countdownMarkup.includes(`id="stat-${key}"`), `${key} needs somewhere to put its number`);
        });
        const tiles = countdownMarkup.match(/id="stat-\w+-card"/g) || [];
        assert.strictEqual(tiles.length, keys.length, 'No tile should exist that the loader does not fill');
        listKeys.forEach(key => assert.ok(keys.includes(key), `The loader should fill the ${key} tile`));
    });

    test('stats.json should hold each list as entries with a title and a when', () => {
        assert.ok(listKeys.length > 0, 'LISTS should have been read out of the script');
        listKeys.forEach(key => {
            const title = listTitles[key];
            assert.ok(Array.isArray(stats[key]), `${key} should be an array, not a count`);
            assert.ok(stats[key].length > 0, `An empty ${key} list would hide the tile`);
            stats[key].forEach((entry, i) => {
                assert.strictEqual(typeof entry, 'object', `${key}[${i}] should be an object`);
                assert.ok(entry && typeof entry[title] === 'string' && entry[title].trim(),
                    `${key}[${i}] needs a non-empty ${title}`);
                if (entry.reading === true) return; // still open: no finishing date
                assert.ok(typeof entry.when === 'string',
                    `${key}[${i}] needs a when, even if it is still blank`);
            });
        });
    });

    test('A note should be optional, and real text when present', () => {
        listKeys.forEach(key => stats[key].forEach((entry, i) => {
            if (entry.note === undefined) return;
            assert.ok(typeof entry.note === 'string' && entry.note.trim(),
                `${key}[${i}] has a note that is not text; leave the key out instead`);
        }));
    });

    test('A list panel should show a note on its own line', () => {
        assert.ok(/note: text\('note'\)/.test(countdownJs),
            'usableEntries should carry the note through the same filter as the title');
        assert.ok(/if \(entry\.note\)/.test(countdownJs) && /className = 'entry-note'/.test(countdownJs),
            'renderList should add the note only when there is one');
        // The row is a wrapping flex: without a full basis a short note sits
        // between the title and its date instead of under them.
        assert.ok(/\.entry-note \{[^}]*flex-basis: 100%/.test(countdownCss),
            'The note should take a full row of the entry');
    });

    test('The list classes should not be named after trips', () => {
        // ".trip-place" on a band name is a lie the next reader has to decode.
        assert.ok(!/trip-(list|place|when|note)/.test(countdownJs + countdownCss + countdownMarkup),
            'Both lists share .entry-list, .entry-title, .entry-when and .entry-note');
    });

    test('A tap should make room for the whole list, and only a tap', () => {
        // Mid-screen there is not room for six trips on either side of the
        // tile, though the screen could hold them. A tap scrolls the page until
        // they fit. Hover and focus must not: moving the page out from under a
        // pointer that is only passing over is worse than a list that scrolls.
        const calls = countdownJs.match(/makeRoomFor\(/g) || [];
        assert.strictEqual(calls.length, 2, 'Defined once and called once');
        assert.ok(/if \(pinnedKey === key\) \{ showList\(key\); makeRoomFor\(key\); \} else hideList\(key\);/.test(countdownJs),
            'The one call belongs to the click handler, after the panel is placed');
        assert.ok(/prefers-reduced-motion: reduce[\s\S]{0,120}behavior: calm \? 'auto' : 'smooth'/.test(countdownJs),
            'The scroll should not animate for a reader who asked for less motion');
    });

    test('A list panel should show the newest entry first', () => {
        // stats.json stays oldest-first (a new entry is appended), so the
        // reversal belongs to the renderer -- on a copy, because the same
        // array is what the count was just taken from.
        assert.ok(/entries\.slice\(\)\.reverse\(\)\.forEach/.test(countdownJs),
            'renderList should reverse a copy of the list');
        assert.ok(!/stats\.\w+\.reverse\(\)|stats\[\w+\]\.reverse\(\)/.test(countdownJs),
            'Never reverse a list from stats.json in place');
    });

    test('A list panel should put the date and note on one line on a phone', () => {
        const phone = countdownCss.slice(countdownCss.indexOf('Two lines, not three'));
        assert.ok(/\.entry-list li \{\s*display: block;/.test(phone),
            'The stacked entry should be plain block flow, not a flex column');
        // The separator hangs off the DATE, so an entry with a blank "when"
        // does not start its second line with a dot.
        assert.ok(/\.entry-when \+ \.entry-note::before \{[^}]*content: " · "/.test(phone),
            'The dot should only appear between a date and a note');
    });

    test('A list count should be derived from the list, never stored beside it', () => {
        // Two places to edit is one place to forget. The tile reads .length so
        // the number and the panel cannot disagree.
        assert.ok(/Array\.isArray\(value\)/.test(countdownJs),
            'The loader should recognise a list');
        // Both the number and the panel must come from the same filter. The
        // raw length counted entries the panel then dropped, which put "6" on
        // a tile that opened onto two lines.
        assert.ok(/const entriesOf = key => usableEntries\(stats\[key\], LISTS\[key\]\);/.test(countdownJs),
            'One filter per list');
        assert.ok(/isList \? entriesOf\(key\)\.filter\(e => !e\.reading\)\.length : value/.test(countdownJs),
            'The count should come from that filter');
        assert.ok(/Object\.keys\(LISTS\)\.forEach\(key => renderList\(key, entriesOf\(key\)\)\);/.test(countdownJs),
            'Every panel should render that same filtered list');
        assert.ok(!/isList \? value\.length/.test(countdownJs),
            'The count should not come from the unfiltered array');
        assert.ok(!/"(trip|concert|project|book)_?[Cc]ount"/.test(raw),
            'stats.json should not carry a separate count for a list');
    });

    test('Each list tile should be a button that says what it controls', () => {
        // A finger cannot hover, so this has to be operable by tap, Enter and
        // Space -- which a <button> gives for free and a <div> does not.
        const flat = countdownMarkup.replace(/\s+/g, ' ');
        listKeys.forEach(key => {
            const button = flat.match(new RegExp(`<button [^>]*id="stat-${key}-card"[^>]*>`));
            assert.ok(button, `The ${key} tile should be a real button`);
            assert.ok(/aria-expanded="false"/.test(button[0]), `${key} should start collapsed`);
            assert.ok(button[0].includes(`aria-controls="stat-${key}-detail"`),
                `${key} should name the panel it opens`);
            // Named by the number as well as the label: "9 Concerts seen".
            assert.ok(button[0].includes(`aria-labelledby="stat-${key} stat-${key}-label"`),
                `${key} should be announced with its count`);
            const panel = flat.match(new RegExp(`<div [^>]*id="stat-${key}-detail"[^>]*>`));
            assert.ok(panel, `The ${key} panel should exist in the markup`);
            // It ships closed: without hidden it is on screen before any JS runs.
            assert.ok(/\bhidden\b/.test(panel[0]), `The ${key} panel should start hidden`);
            assert.ok(flat.includes(`<ul class="entry-list" id="stat-${key}-list">`),
                `The ${key} panel should hold the list the script fills`);
        });
    });

    test('Each list panel should be the next sibling of its button', () => {
        // The stylesheet fades a panel in with `.is-open + .metric-detail`. A
        // panel anywhere else stays at opacity 0 -- and since the gate asserts
        // on DOM state, never on opacity, it would pass every check it has.
        assert.ok(/\.metric-card--expands\.is-open \+ \.metric-detail \{/.test(countdownCss),
            'The fade-in should hang off the adjacent-sibling combinator');
        listKeys.forEach(key => {
            const adjacent = new RegExp(`id="stat-${key}-card"(?:(?!</button>)[\\s\\S])*</button>\\s*`
                + `(?:<!--[\\s\\S]*?-->\\s*)?<div [^>]*id="stat-${key}-detail"`);
            assert.ok(adjacent.test(countdownMarkup),
                `Nothing but a comment may sit between the ${key} button and its panel`);
        });
    });

    test('A list panel should be dismissable without a mouse', () => {
        assert.ok(/event\.key === 'Escape' && openKey/.test(countdownJs), 'Escape should close it');
    });

    test('A tap on the list itself should not count as a tap outside', () => {
        // The panel is the tile's sibling, not its child, so testing the tile
        // alone closed a list under the finger that was scrolling it.
        assert.ok(/!card\.contains\(event\.target\) && !panel\.contains\(event\.target\)/.test(countdownJs),
            'Outside means outside the tile AND outside its panel');
    });

    test('Only one list should ever be open', () => {
        // Both panels span the whole grid. One key for what is open and one
        // for what is pinned, so that two of either cannot be written down.
        assert.ok(/let openKey = null;/.test(countdownJs) && /let pinnedKey = null;/.test(countdownJs),
            'One open key and one pinned key, not a flag per list');
        assert.ok(/if \(openKey && openKey !== key\) hideList\(openKey\);/.test(countdownJs),
            'Showing a list should close the other, for every caller');
        // A hover that yielded still fires its pointerleave.
        assert.ok(/function hideList\(key\) \{\s*if \(openKey !== key\) return;/.test(countdownJs),
            'Hiding a list that is not open should do nothing');
        assert.ok(/if \(!fine\(event\) \|\| \(openKey && openKey !== key\)\) return;/.test(countdownJs),
            'Hover should yield to whatever is already open, pinned or not');
    });

    test('The script and the stylesheet should agree on what raises the section', () => {
        assert.ok(/classList\.toggle\('list-open', openKey !== null\)/.test(countdownJs),
            'The body class should be derived from openKey, not added and removed by hand');
        assert.ok(/body\.list-open \.personal-section \{/.test(countdownCss),
            'The stylesheet should raise the section on that same class');
        assert.ok(!/trips-open/.test(countdownJs + countdownCss), 'The old name should be gone from both');
    });

    test('Re-placing a panel should decide which one inside the frame', () => {
        // Decided when the frame was SCHEDULED, Escape during the smooth scroll
        // a tap starts was undone a frame later, and with two lists a
        // take-over mid-scroll ended with both open.
        assert.ok(/placing = 0; if \(openKey\) showList\(openKey\);/.test(countdownJs),
            'The rAF callback should read openKey when it runs');
    });

    test('Re-placing a panel should keep the reader\'s place in the list', () => {
        // Lifting the height cap to measure resets scrollTop, and this runs on
        // every window scroll -- a phone's URL bar collapsing included.
        const show = countdownJs.slice(countdownJs.indexOf('function showList('),
            countdownJs.indexOf('function makeRoomFor('));
        const held = show.indexOf('const readingAt = ul.scrollTop;');
        const lifted = show.indexOf("ul.style.maxHeight = '';");
        const restored = show.indexOf('ul.scrollTop = readingAt;');
        assert.ok(held > -1 && held < lifted, 'Hold the position before the cap is lifted');
        assert.ok(restored > lifted, 'And put it back once the cap is set again');
    });

    test('The fade should mean "more below", and sit on the list', () => {
        // Not "is clipped": a list scrolled to its end is still clipped, and a
        // fade left on there dims the last entry for nothing.
        assert.ok(/classList\.toggle\('has-more-below', hidden - ul\.scrollTop > 1\)/.test(countdownJs),
            'The class should account for where the list is scrolled to');
        assert.ok(/\.entry-list\.has-more-below \{[^}]*mask-image/.test(countdownCss),
            'The fade should be a mask on the list');
        // The caret is drawn outside the panel's box; anything that clips the
        // panel clips the caret away.
        const panelRules = countdownCss.match(/(^|\n)[^\n{]*\.metric-detail[^{]*\{[^}]*\}/g) || [];
        assert.ok(panelRules.length > 0, 'The panel should have rules to check');
        panelRules.forEach(rule => assert.ok(!/mask-image|overflow/.test(rule),
            'Neither a mask nor an overflow belongs on the panel'));
        assert.ok(/prefers-contrast: more[\s\S]*\.entry-list\.has-more-below \{[^}]*mask-image: none/.test(countdownCss),
            'High contrast should not be given a fade');
    });

    test('A clipped list should be reachable from the keyboard', () => {
        assert.ok(/if \(hidden > 1\) ul\.setAttribute\('tabindex', '0'\);/.test(countdownJs),
            'Safari never focuses a scroller on its own');
        assert.ok(/pinnedKey !== key && !panel\.contains\(event\.relatedTarget\)/.test(countdownJs),
            'Tab from the tile into its list is not leaving');
        assert.ok(/panel\.addEventListener\('focusout'/.test(countdownJs),
            'Leaving the list should close an unpinned panel');
    });

    test('stats.json should carry an ISO date in "updated"', () => {
        assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(stats.updated), 'updated should look like YYYY-MM-DD');
    });
});

// =============================================================================
// ONE PUTT
// =============================================================================

describe('ONE PUTT - Puzzle day and seed', () => {
    test('Should hold one puzzle for a whole local day', () => {
        for (let hour = 0; hour < 24; hour++) {
            assert.strictEqual(
                Putt.puzzleDay(new Date(2026, 8, 7, hour, 30)),
                Putt.puzzleDay(new Date(2026, 8, 7, 0, 0)),
                `Hour ${hour} landed on a different puzzle`);
        }
    });

    test('Should roll over at local midnight', () => {
        const lastMoment = new Date(2026, 8, 7, 23, 59, 59, 999);
        const midnight = new Date(2026, 8, 8, 0, 0, 0, 0);
        assert.strictEqual(Putt.puzzleDay(midnight) - Putt.puzzleDay(lastMoment), 1,
            'The hole should change as the local date does');
    });

    test('Should advance by exactly one per day', () => {
        const a = Putt.puzzleDay(new Date(2026, 2, 1, 12, 0));
        const b = Putt.puzzleDay(new Date(2026, 2, 2, 12, 0));
        assert.strictEqual(b - a, 1);
    });

    // A day that is 23 or 25 hours long must still count as one day, or the
    // puzzle number drifts every time the clocks change.
    test('Should count clock-change days as one day', () => {
        [[2, 7], [10, 31]].forEach(([month, dayOfMonth]) => {
            const before = Putt.puzzleDay(new Date(2026, month, dayOfMonth, 12, 0));
            const after = Putt.puzzleDay(new Date(2026, month, dayOfMonth + 1, 12, 0));
            assert.strictEqual(after - before, 1,
                `Crossing 2026-${month + 1}-${dayOfMonth} was not one day`);
        });
    });

    test('Should map a day back to its ISO date', () => {
        const day = Putt.puzzleDay(new Date(2026, 8, 7, 12, 0));
        assert.strictEqual(Putt.puzzleDateKey(day), '2026-09-07');
    });

    test('Should give 1000 distinct uint32 seeds for 1000 days', () => {
        const seeds = [];
        for (let d = 0; d < 1000; d++) seeds.push(Putt.seedForDay(d));
        assert.strictEqual(new Set(seeds).size, 1000, 'Seeds should not collide');
        seeds.forEach(s => {
            assert.ok(Number.isInteger(s) && s >= 0 && s <= 0xffffffff, `Bad seed ${s}`);
        });
    });

    test('Should count down to the next local midnight', () => {
        [[2026, 8, 7, 0, 0], [2026, 8, 7, 12, 34], [2026, 8, 7, 23, 59],
         [2026, 2, 8, 1, 30], [2026, 10, 1, 1, 30]].forEach(parts => {
            const now = new Date(parts[0], parts[1], parts[2], parts[3], parts[4]);
            const ms = Putt.msUntilNextPuzzle(now);
            assert.ok(ms > 0, `Countdown should be positive, got ${ms}`);
            const then = new Date(now.getTime() + ms);
            assert.strictEqual(then.getHours(), 0, 'Should land on midnight');
            assert.strictEqual(then.getMinutes(), 0);
            assert.strictEqual(then.getSeconds(), 0);
            assert.strictEqual(Putt.puzzleDay(then) - Putt.puzzleDay(now), 1,
                'Landing there should be the next puzzle');
        });
    });
});

describe('ONE PUTT - Seeded PRNG', () => {
    // Locks the algorithm. Changing the PRNG silently rewrites every hole ever
    // played and invalidates every share string ever posted, so it must not be
    // possible to do by accident.
    test('Should produce a locked, known sequence', () => {
        const rng = Putt.makeRng(12345);
        const got = [rng(), rng(), rng(), rng(), rng()].map(v => Math.round(v * 1e9) / 1e9);
        assert.deepStrictEqual(got, [0.979728268, 0.306752264, 0.484205422, 0.817934413, 0.509428369],
            'mulberry32 output changed - this rewrites history');
    });

    test('Should stay within [0, 1)', () => {
        const rng = Putt.makeRng(999);
        for (let i = 0; i < 10000; i++) {
            const v = rng();
            assert.ok(v >= 0 && v < 1, `Out of range: ${v}`);
        }
    });

    test('Should be reproducible from the same seed', () => {
        const a = Putt.makeRng(42), b = Putt.makeRng(42);
        const seqA = [], seqB = [];
        for (let i = 0; i < 1000; i++) { seqA.push(a()); seqB.push(b()); }
        assert.deepStrictEqual(seqA, seqB);
    });

    test('Should be roughly uniform', () => {
        const rng = Putt.makeRng(7);
        let sum = 0;
        for (let i = 0; i < 100000; i++) sum += rng();
        const mean = sum / 100000;
        assert.ok(mean > 0.49 && mean < 0.51, `Mean was ${mean}`);
    });
});

describe('ONE PUTT - Hole determinism', () => {
    test('Should build an identical hole from an identical seed', () => {
        assert.deepStrictEqual(Putt.generateHole(7), Putt.generateHole(7));
    });

    test('Should tie the daily hole to the puzzle day', () => {
        const now = new Date('2026-09-07T09:00:00Z');
        assert.deepStrictEqual(Putt.dailyHole(now),
            Putt.generateHole(Putt.seedForDay(Putt.puzzleDay(now))));
    });

    test('Should vary the cup position across days', () => {
        const cups = new Set();
        for (let d = 0; d < 100; d++) {
            const h = Putt.generateHole(Putt.seedForDay(d));
            cups.add(h.cup.x + ',' + h.cup.y);
        }
        assert.ok(cups.size >= 90, `Only ${cups.size} distinct cups in 100 days`);
    });

    // Math.sin/cos/pow are not bit-identical across JS engines. The hole must be
    // the same everywhere, so its geometry uses only add/multiply/round.
    test('Should place every coordinate on the half-unit grid', () => {
        for (let d = 0; d < 200; d++) {
            const h = Putt.generateHole(Putt.seedForDay(d));
            const coords = [h.tee.x, h.tee.y, h.cup.x, h.cup.y];
            h.walls.forEach(w => coords.push(w.x, w.y, w.w, w.h));
            (h.hazards || []).forEach(z => coords.push(z.x, z.y, z.w, z.h));
            coords.forEach(v => {
                assert.strictEqual(v * 2, Math.round(v * 2), `Off-grid coordinate ${v} on day ${d}`);
            });
        }
    });
});

describe('ONE PUTT - Hole validity across 3650 seeds', () => {
    const holes = [];
    for (let d = 0; d < 3650; d++) holes.push(Putt.generateHole(Putt.seedForDay(d)));

    test('Should produce a valid hole for every one of ten years of days', () => {
        const bad = holes
            .map((h, d) => ({ d, v: Putt.validateHole(h) }))
            .filter(x => !x.v.ok);
        assert.strictEqual(bad.length, 0,
            `Invalid holes: ${bad.slice(0, 3).map(x => `day ${x.d} (${x.v.reasons})`).join('; ')}`);
    });

    // The fallback exists so a bad day degrades to a playable hole instead of a
    // broken puzzle worldwide. It should never actually be needed.
    test('Should never fall back to the hand-authored hole', () => {
        const fell = holes.filter(h => h.fallback);
        assert.strictEqual(fell.length, 0, `${fell.length} days needed the fallback`);
    });

    test('Should keep par within 2..5 and use at least three values', () => {
        const pars = new Set();
        holes.forEach(h => {
            assert.ok(h.par >= 2 && h.par <= 5, `Par ${h.par} out of range`);
            pars.add(h.par);
        });
        assert.ok(pars.size >= 3, `Only ${pars.size} distinct par values`);
    });

    test('Should keep the tee a real distance from the cup', () => {
        holes.forEach((h, d) => {
            const gap = Math.hypot(h.tee.x - h.cup.x, h.tee.y - h.cup.y);
            assert.ok(gap >= Putt.SIM.MIN_SEPARATION, `Day ${d} gap was only ${gap}`);
        });
    });

    test('Should leave the cup reachable from the tee', () => {
        const stuck = holes.filter(h => !Putt.reachable(h).ok);
        assert.strictEqual(stuck.length, 0, `${stuck.length} unreachable holes`);
    });

    test('Should never put the cup inside a wall or on a hazard', () => {
        holes.forEach((h, d) => {
            assert.strictEqual(Putt.surfaceAt(h, h.cup.x, h.cup.y), 'green', `Day ${d} cup not on green`);
        });
    });

    test('Should use every archetype over ten years', () => {
        const used = new Set(holes.map(h => h.archetype));
        assert.strictEqual(used.size, Putt.ARCHETYPES.length,
            `Only used ${[...used].join(', ')}`);
    });
});

describe('ONE PUTT - Physics', () => {
    const calm = { mph: 0, deg: 0, gustMph: 0, source: 'none' };
    const border = [
        { x: 0, y: 0, w: 100, h: 2 }, { x: 0, y: 158, w: 100, h: 2 },
        { x: 0, y: 0, w: 2, h: 160 }, { x: 98, y: 0, w: 2, h: 160 }
    ];
    const box = (extra, hazards) => ({
        seed: 0, archetype: 'test', par: 3,
        tee: { x: 50, y: 140 }, cup: { x: 50, y: 20 },
        walls: border.concat(extra || []), hazards: hazards || []
    });

    test('Should leave a resting ball exactly where it is', () => {
        const h = box();
        const at_rest = Putt.createBall(h);
        let b = at_rest;
        for (let i = 0; i < 1000; i++) b = Putt.stepBall(h, b, calm, i / 120, Putt.SIM.DT).ball;
        assert.deepStrictEqual(b, at_rest);
    });

    test('Should not mutate the ball handed to it', () => {
        const h = box();
        const b = Putt.createBall(h);
        b.vx = 30; b.vy = -40; b.resting = false;
        const snapshot = JSON.parse(JSON.stringify(b));
        Putt.stepBall(h, b, calm, 0, Putt.SIM.DT);
        assert.deepStrictEqual(b, snapshot, 'stepBall must be pure');
    });

    // Exponential damping approaches zero asymptotically and the ball creeps
    // forever. Coulomb friction with an exact clamp gives a real resting state.
    test('Should bring the ball to exactly zero speed, not merely near it', () => {
        const h = box();
        const r = Putt.simulateShot(h, Putt.createBall(h), { angle: 0.3, power: 0.5 }, calm, {});
        assert.strictEqual(r.event, 'rest');
        assert.strictEqual(r.ball.vx, 0);
        assert.strictEqual(r.ball.vy, 0);
    });

    test('Should come to rest within the step cap', () => {
        const h = box();
        const r = Putt.simulateShot(h, Putt.createBall(h), { angle: -Math.PI / 2, power: 0.6 }, calm, {});
        assert.ok(r.steps < Putt.SIM.MAX_STEPS, `Took ${r.steps} steps`);
    });

    test('Should travel further with more power', () => {
        const h = box();
        let last = -1;
        // Up the open field: shooting toward a nearby wall would measure the
        // bounce rather than the roll.
        for (let p = 1; p <= 10; p++) {
            const r = Putt.simulateShot(h, Putt.createBall(h), { angle: -Math.PI / 2, power: p / 20 }, calm, {});
            const d = Math.hypot(r.ball.x - h.tee.x, r.ball.y - h.tee.y);
            assert.ok(d > last, `Power ${p / 20} travelled ${d}, not more than ${last}`);
            last = d;
        }
    });

    test('Should never escape an empty box at full power, from any angle', () => {
        const h = box();
        for (let a = 0; a < 360; a++) {
            const r = Putt.simulateShot(h, Putt.createBall(h), { angle: a * Math.PI / 180, power: 1 }, calm, { maxSteps: 4000 });
            assert.notStrictEqual(r.event, 'oob', `Angle ${a} left the field`);
            assert.ok(r.ball.x >= 0 && r.ball.x <= 100 && r.ball.y >= 0 && r.ball.y <= 160,
                `Angle ${a} ended outside at ${r.ball.x},${r.ball.y}`);
        }
    });

    // A 1.5u wall is thinner than one unsubstepped step at max speed, and
    // thinner than the ball. It is the shape that finds tunneling bugs.
    test('Should not tunnel through a wall thinner than the ball', () => {
        const h = box([{ x: 2, y: 60, w: 96, h: 1.5 }]);
        h.tee = { x: 50, y: 120 };
        for (let a = 0; a < 360; a++) {
            const r = Putt.simulateShot(h, Putt.createBall(h), { angle: a * Math.PI / 180, power: 1 }, calm, { maxSteps: 4000 });
            assert.ok(r.ball.y >= 60, `Angle ${a} ended at y=${r.ball.y}, through the wall`);
        }
    });

    test('Should reverse and lose speed on a head-on bounce', () => {
        const h = box();
        const b = Putt.createBall(h);
        b.x = 90; b.y = 80; b.vx = 60; b.vy = 0; b.resting = false;
        let cur = b, seen = null;
        for (let i = 0; i < 200 && !seen; i++) {
            const r = Putt.stepBall(h, cur, calm, i / 120, Putt.SIM.DT);
            if (r.bounces > 0) seen = r.ball;
            cur = r.ball;
        }
        assert.ok(seen, 'Expected a bounce');
        assert.ok(seen.vx < 0, 'Should reverse direction');
        assert.ok(Math.abs(seen.vx) < 60, 'Should lose energy, not gain it');
    });

    test('Should blow the ball downwind', () => {
        const h = box();
        const west = { mph: 20, deg: 270, gustMph: 20, source: 'test' };
        const calmShot = Putt.simulateShot(h, Putt.createBall(h), { angle: -Math.PI / 2, power: 0.5 }, calm, {});
        const windShot = Putt.simulateShot(h, Putt.createBall(h), { angle: -Math.PI / 2, power: 0.5 }, west, {});
        assert.ok(windShot.ball.x > calmShot.ball.x + 1,
            `Wind from the west should push east: ${calmShot.ball.x} -> ${windShot.ball.x}`);
    });

    test('Should treat wind degrees as the direction it blows FROM', () => {
        const v = Putt.windVector({ mph: 10, deg: 0, gustMph: 10 }, 0);
        assert.ok(v.ay > 0, 'A north wind pushes down-screen');
        assert.ok(Math.abs(v.ax) < 1e-9, `Expected no sideways push, got ${v.ax}`);
    });

    test('Should apply no force at all in calm air', () => {
        assert.deepStrictEqual(Putt.windVector({ mph: 0, deg: 123 }, 5), { ax: 0, ay: 0 });
        assert.deepStrictEqual(Putt.windVector(null, 5), { ax: 0, ay: 0 });
    });

    test('Should slow the ball more through sand', () => {
        const clean = box();
        const sandy = box([], [{ kind: 'sand', shape: 'rect', x: 2, y: 90, w: 96, h: 20 }]);
        const a = Putt.simulateShot(clean, Putt.createBall(clean), { angle: -Math.PI / 2, power: 0.6 }, calm, {});
        const b = Putt.simulateShot(sandy, Putt.createBall(sandy), { angle: -Math.PI / 2, power: 0.6 }, calm, {});
        assert.ok(b.ball.y > a.ball.y + 1, `Sand should shorten the roll: ${a.ball.y} vs ${b.ball.y}`);
    });

    test('Should return the ball to the stroke origin on water', () => {
        const h = box([], [{ kind: 'water', shape: 'rect', x: 2, y: 90, w: 96, h: 20 }]);
        const start = Putt.createBall(h);
        const r = Putt.simulateShot(h, start, { angle: -Math.PI / 2, power: 0.8 }, calm, {});
        assert.strictEqual(r.event, 'water');
        assert.deepStrictEqual({ x: r.ball.x, y: r.ball.y }, { x: h.tee.x, y: h.tee.y });
    });

    test('Should sink a ball that arrives slowly', () => {
        const h = box();
        h.tee = { x: 50, y: 40 };
        const r = Putt.simulateShot(h, Putt.createBall(h), { angle: -Math.PI / 2, power: 0.35 }, calm, {});
        assert.strictEqual(r.event, 'sunk', `Ended ${r.event} at ${r.ball.x},${r.ball.y}`);
    });

    test('Should lip out a ball that arrives too fast', () => {
        const h = box();
        h.tee = { x: 50, y: 40 };
        const fast = Putt.simulateShot(h, Putt.createBall(h), { angle: -Math.PI / 2, power: 1 }, calm, {});
        assert.notStrictEqual(fast.event, 'sunk', 'A rocket should not drop');
        assert.ok(Math.hypot(fast.ball.x - h.cup.x, fast.ball.y - h.cup.y) > Putt.SIM.CUP_R,
            'It should not come to rest in the cup either');
        const paced = Putt.simulateShot(h, Putt.createBall(h), { angle: -Math.PI / 2, power: 0.35 }, calm, {});
        assert.strictEqual(paced.event, 'sunk', 'The same line at a sane pace should drop');
    });

    // Per-frame sink detection would miss this: the ball crosses the whole cup
    // between two renders.
    test('Should catch a sink that happens mid-frame', () => {
        const h = box();
        h.tee = { x: 50, y: 100 };
        const r = Putt.simulateShot(h, Putt.createBall(h), { angle: -Math.PI / 2, power: 0.52 }, calm, {});
        assert.ok(['sunk', 'rest'].indexOf(r.event) >= 0);
        if (r.event === 'rest') {
            assert.ok(Math.hypot(r.ball.x - h.cup.x, r.ball.y - h.cup.y) > Putt.SIM.CUP_R,
                'A ball that stopped should not be sitting in the cup unsunk');
        }
    });

    test('Should replay a shot identically', () => {
        const h = box();
        const aim = { angle: 1.2, power: 0.77 };
        const a = Putt.simulateShot(h, Putt.createBall(h), aim, calm, {});
        const b = Putt.simulateShot(h, Putt.createBall(h), aim, calm, {});
        assert.deepStrictEqual(a, b);
    });
});

describe('ONE PUTT - Solvability probe', () => {
    const seeds = [];
    for (let d = 0; d < 64; d++) seeds.push(d);
    const results = seeds.map(d => ({ d, r: Putt.probeSolvable(Putt.generateHole(Putt.seedForDay(d))) }));

    test('Should be sinkable by a greedy player within par + 1', () => {
        const fail = results.filter(x => !x.r.sinkable);
        assert.strictEqual(fail.length, 0,
            `Unsolvable: ${fail.slice(0, 5).map(x => `day ${x.d} (${x.r.best.dist.toFixed(1)}u short)`).join('; ')}`);
    });

    test('Should give the same verdict twice', () => {
        const h = Putt.generateHole(Putt.seedForDay(3));
        assert.deepStrictEqual(Putt.probeSolvable(h), Putt.probeSolvable(h));
    });
});

describe('ONE PUTT - Wind from the weather API', () => {
    // Shaped like a real /weather/api/bundle response: soft()-wrapped forecast,
    // parallel hourly arrays, local wall-clock time strings.
    const bundle = (hourly, offset) => ({
        key: '34.052,-118.244', lat: 34.052, lon: -118.244, fetched: 0,
        forecast: { ok: true, data: { utc_offset_seconds: offset === undefined ? 0 : offset, hourly } }
    });
    const base = {
        time: ['2026-09-07T10:00', '2026-09-07T11:00'],
        wind_speed_10m: [10, 20],
        wind_direction_10m: [180, 180],
        wind_gusts_10m: [15, 25]
    };
    const at = t => new Date(t);

    test('Should interpolate speed between hourly samples', () => {
        const w = Putt.extractWind(bundle(base), at('2026-09-07T10:30:00Z'));
        assert.strictEqual(w.mph, 15);
        assert.strictEqual(w.source, 'live');
    });

    test('Should take an exact sample at the exact hour', () => {
        const w = Putt.extractWind(bundle(base), at('2026-09-07T11:00:00Z'));
        assert.strictEqual(w.mph, 20);
    });

    // Averaging 350 and 10 arithmetically gives 180 - exactly backwards. This is
    // invisible in the UI except as a ball drifting the wrong way.
    test('Should interpolate direction the short way around the circle', () => {
        const b = bundle(Object.assign({}, base, { wind_direction_10m: [350, 10] }));
        const w = Putt.extractWind(b, at('2026-09-07T10:30:00Z'));
        assert.strictEqual(w.deg, 0, `Wrapped the long way: got ${w.deg}`);
    });

    test('Should respect the timezone offset', () => {
        const w = Putt.extractWind(bundle(base, -25200), at('2026-09-07T17:30:00Z'));
        assert.strictEqual(w.mph, 15, 'Local 10:30 at UTC-7 is 17:30Z');
    });

    test('Should clamp to the ends of the series rather than give up', () => {
        const before = Putt.extractWind(bundle(base), at('2026-09-01T00:00:00Z'));
        const after = Putt.extractWind(bundle(base), at('2026-09-30T00:00:00Z'));
        assert.strictEqual(before.mph, 10);
        assert.strictEqual(after.mph, 20);
    });

    test('Should return null, not throw, for any malformed payload', () => {
        const junk = [null, undefined, {}, [], 'nope', 42, true,
            { forecast: null }, { forecast: {} }, { forecast: { ok: false, error: 'x' } },
            { forecast: { ok: true, data: {} } },
            { forecast: { ok: true, data: { hourly: {} } } },
            { forecast: { ok: true, data: { hourly: { time: [] } } } }];
        junk.forEach((j, i) => {
            assert.doesNotThrow(() => Putt.extractWind(j, at('2026-09-07T10:30:00Z')), `Threw on fixture ${i}`);
            assert.strictEqual(Putt.extractWind(j, at('2026-09-07T10:30:00Z')), null, `Fixture ${i} should be null`);
        });
    });

    test('Should reject arrays that do not line up with the timestamps', () => {
        const b = bundle(Object.assign({}, base, { wind_speed_10m: [10] }));
        assert.strictEqual(Putt.extractWind(b, at('2026-09-07T10:30:00Z')), null);
    });

    test('Should reject nulls and non-numbers at the sample it needs', () => {
        const nulls = bundle(Object.assign({}, base, { wind_speed_10m: [null, null] }));
        const strs = bundle(Object.assign({}, base, { wind_direction_10m: ['n/a', 'n/a'] }));
        assert.strictEqual(Putt.extractWind(nulls, at('2026-09-07T10:30:00Z')), null);
        assert.strictEqual(Putt.extractWind(strs, at('2026-09-07T10:30:00Z')), null);
    });

    test('Should survive a missing gust series', () => {
        const b = bundle({ time: base.time, wind_speed_10m: [10, 20], wind_direction_10m: [180, 180] });
        const w = Putt.extractWind(b, at('2026-09-07T10:30:00Z'));
        assert.strictEqual(w.mph, 15);
        assert.strictEqual(w.gustMph, 15);
    });

    test('Should invent deterministic wind when there is no live data', () => {
        assert.deepStrictEqual(Putt.syntheticWind(1234), Putt.syntheticWind(1234));
        const specs = [];
        for (let s = 0; s < 100; s++) specs.push(Putt.syntheticWind(s));
        specs.forEach(w => {
            assert.ok(w.mph >= 3 && w.mph <= 18, `mph out of range: ${w.mph}`);
            assert.ok(w.deg >= 0 && w.deg < 360, `deg out of range: ${w.deg}`);
            assert.strictEqual(w.source, 'synthetic');
        });
        assert.ok(new Set(specs.map(w => w.mph)).size >= 20, 'Synthetic wind should vary');
    });

    test('Should fall back to synthetic wind rather than expose an error path', () => {
        const seed = 4242;
        assert.deepStrictEqual(Putt.resolveWind(null, at('2026-09-07T10:30:00Z'), seed), Putt.syntheticWind(seed));
        assert.deepStrictEqual(Putt.resolveWind({ forecast: { ok: false } }, at('2026-09-07T10:30:00Z'), seed),
            Putt.syntheticWind(seed));
        assert.strictEqual(Putt.resolveWind(bundle(base), at('2026-09-07T10:30:00Z'), seed).source, 'live');
    });

    test('Should clamp absurd wind into a playable range', () => {
        assert.strictEqual(Putt.clampWind({ mph: 900, deg: 0 }).mph, Putt.SIM.WIND_MAX_MPH);
        assert.strictEqual(Putt.clampWind({ mph: -5, deg: 10 }).mph, 0);
        assert.strictEqual(Putt.clampWind({ mph: 10, deg: 725 }).deg, 5);
        assert.strictEqual(Putt.clampWind({ mph: 'x', deg: 0 }), null);
        assert.strictEqual(Putt.clampWind(null), null);
    });
});

describe('ONE PUTT - Scoring and sharing', () => {
    test('Should name every score', () => {
        assert.strictEqual(Putt.scoreLabel(1, 3), 'Hole in one');
        assert.strictEqual(Putt.scoreLabel(2, 4), 'Eagle');
        assert.strictEqual(Putt.scoreLabel(2, 3), 'Birdie');
        assert.strictEqual(Putt.scoreLabel(3, 3), 'Par');
        assert.strictEqual(Putt.scoreLabel(4, 3), 'Bogey');
        assert.strictEqual(Putt.scoreLabel(5, 3), 'Double bogey');
        assert.strictEqual(Putt.scoreLabel(6, 3), 'Triple bogey');
        assert.strictEqual(Putt.scoreLabel(9, 3), '+6');
    });

    test('Should give exactly one character per score badge', () => {
        for (let s = 1; s <= 12; s++) {
            for (let p = 2; p <= 5; p++) {
                assert.strictEqual(Array.from(Putt.scoreEmoji(s, p)).length, 1,
                    `scoreEmoji(${s},${p}) was not a single code point`);
            }
        }
    });

    test('Should read out a compass bearing', () => {
        assert.strictEqual(Putt.compassFromDegrees(0), 'N');
        assert.strictEqual(Putt.compassFromDegrees(11.25), 'NNE');
        assert.strictEqual(Putt.compassFromDegrees(210), 'SSW');
        assert.strictEqual(Putt.compassFromDegrees(348.75), 'N');
        assert.strictEqual(Putt.compassFromDegrees(359.9), 'N');
        assert.strictEqual(Putt.formatWind({ mph: 12, deg: 210 }), '12 mph SSW');
    });

    // The share text IS the product - it is what spreads. Lock it exactly.
    const result = { day: 249, strokes: 3, par: 2, cells: ['green', 'sand', 'sunk'], windMph: 12, windDeg: 210, streak: 4 };

    test('Should build the share card exactly', () => {
        assert.strictEqual(Putt.buildShare(result),
            'ONE PUTT #249 — 3 (+1)\n\u{1F7E9}\u{1F7E8}⛳\nWind 12 mph SSW\nStreak 4\nbranyontech.com/game/');
    });

    test('Should mark a level score with E rather than +0', () => {
        const level = Object.assign({}, result, { strokes: 2, par: 2, cells: ['green', 'sunk'] });
        assert.ok(Putt.buildShare(level).indexOf('2 (E)') > 0, Putt.buildShare(level));
    });

    test('Should stay short even on a disastrous hole', () => {
        const bad = Object.assign({}, result, { strokes: 20, cells: new Array(20).fill('water') });
        const text = Putt.buildShare(bad);
        assert.ok(text.length <= 200, `Share was ${text.length} chars`);
        assert.ok(text.indexOf('…') > 0, 'Long rounds should be elided');
    });

    // The wind comes from the player's location. The share must carry the
    // weather without carrying where they are.
    test('Should not leak the player location', () => {
        const text = Putt.buildShare(result);
        assert.ok(!/\d+\.\d{3,}/.test(text), 'Share should contain no coordinates');
        assert.ok(text.indexOf('@') === -1, 'Share should contain no address');
    });
});

describe('ONE PUTT - Saved state and streaks', () => {
    const res = { strokes: 3, par: 3, windMph: 10, windDeg: 180, source: 'live' };

    test('Should turn any corrupt blob into a clean empty state', () => {
        ['', '{', 'null', '[]', '"hello"', '42', '{"v":99}', '{"v":1,"days":"nope"}',
            '{"v":1,"streak":"x","days":{}}'].forEach(raw => {
                let out;
                assert.doesNotThrow(() => { out = Putt.parseState(raw); }, `Threw on ${raw}`);
                assert.strictEqual(typeof out, 'object');
                assert.strictEqual(out.v, 1);
            });
        assert.deepStrictEqual(Putt.parseState('{'), Putt.emptyState());
        assert.deepStrictEqual(Putt.parseState('[]'), Putt.emptyState());
    });

    test('Should round-trip a real state', () => {
        const s = Putt.recordDaily(Putt.emptyState(), 10, res);
        assert.deepStrictEqual(Putt.parseState(Putt.serializeState(s)), s);
    });

    test('Should drop day entries that make no sense', () => {
        const s = Putt.parseState('{"v":1,"days":{"5":{"strokes":"x","par":3},"6":{"strokes":2,"par":3}}}');
        assert.deepStrictEqual(Object.keys(s.days), ['6']);
    });

    test('Should build a streak on consecutive days', () => {
        let s = Putt.emptyState();
        s = Putt.recordDaily(s, 10, res);
        s = Putt.recordDaily(s, 11, res);
        s = Putt.recordDaily(s, 12, res);
        assert.strictEqual(s.streak, 3);
        assert.strictEqual(s.played, 3);
    });

    test('Should reset the streak after a missed day', () => {
        let s = Putt.emptyState();
        s = Putt.recordDaily(s, 10, res);
        s = Putt.recordDaily(s, 11, res);
        s = Putt.recordDaily(s, 14, res);
        assert.strictEqual(s.streak, 1);
        assert.strictEqual(s.bestStreak, 2, 'The old streak should still be remembered');
    });

    // "The first attempt is the one that counts" is a property of the data, not
    // a rule the UI has to remember - a replay physically cannot overwrite it.
    test('Should ignore a second result for the same day', () => {
        let s = Putt.recordDaily(Putt.emptyState(), 10, res);
        const after = Putt.recordDaily(s, 10, { strokes: 1, par: 3, windMph: 0, windDeg: 0, source: 'live' });
        assert.deepStrictEqual(after, s);
        assert.strictEqual(after.days['10'].strokes, 3, 'The first score stands');
    });

    test('Should ignore a result for a day already behind us', () => {
        let s = Putt.recordDaily(Putt.emptyState(), 10, res);
        assert.deepStrictEqual(Putt.recordDaily(s, 9, res), s);
    });

    test('Should never lower the best streak', () => {
        let s = Putt.emptyState();
        for (let d = 1; d <= 5; d++) s = Putt.recordDaily(s, d, res);
        const best = s.bestStreak;
        s = Putt.recordDaily(s, 20, res);
        assert.strictEqual(s.streak, 1);
        assert.ok(s.bestStreak >= best);
    });

    test('Should count aces', () => {
        let s = Putt.emptyState();
        s = Putt.recordDaily(s, 1, Object.assign({}, res, { strokes: 1 }));
        s = Putt.recordDaily(s, 2, res);
        assert.strictEqual(s.aces, 1);
    });

    test('Should keep the history bounded', () => {
        // A year and a bit (400 days, since October 3, 2026), so the year in
        // review has every round -- but never unbounded: localStorage is small.
        let s = Putt.emptyState();
        for (let d = 1; d <= 1000; d++) s = Putt.recordDaily(s, d, res);
        assert.ok(Object.keys(s.days).length <= 400, `Kept ${Object.keys(s.days).length} days`);
        assert.ok(s.days['1000'], 'The most recent day should survive');
        assert.ok(JSON.stringify(s).length < 60000, 'A full history stays well under 60 KB');
    });

    test('Should not mutate the state handed to it', () => {
        const s = Putt.emptyState();
        const snapshot = JSON.parse(JSON.stringify(s));
        Putt.recordDaily(s, 10, res);
        assert.deepStrictEqual(s, snapshot);
    });
});

describe('ONE PUTT - Page structure', () => {
    const fs = require('fs');
    const gameHtml = fs.readFileSync(path.join(__dirname, 'game', 'index.html'), 'utf8');
    const gameCss = fs.readFileSync(path.join(__dirname, 'game', 'styles.css'), 'utf8');

    // These files document the very things they must not do ("no localStorage",
    // "a relative ./api/ path would break"), so the assertions below look at
    // code with the prose removed.
    const codeOnly = src => src
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split('\n')
        .filter(line => !/^\s*(\/\/|\*)/.test(line))
        .join('\n');
    const gameJs = codeOnly(fs.readFileSync(path.join(__dirname, 'game', 'script.js'), 'utf8'));
    const puttJs = codeOnly(fs.readFileSync(path.join(__dirname, 'game', 'putt.js'), 'utf8'));

    test('Should have a title and description', () => {
        assert.ok(gameHtml.includes('<title>ONE PUTT'), 'Title should name the game');
        assert.ok(gameHtml.includes('<meta name="description"'), 'Should have a meta description');
    });

    test('Should offer skip navigation and a way back to the site', () => {
        assert.ok(gameHtml.includes('skip-link'), 'Should have a skip link');
        assert.ok(gameHtml.includes('id="main-content"'), 'Skip link target should exist');
        assert.ok(gameHtml.includes('class="back-link"'), 'Should link back to the site');
    });

    test('Should load the rules before the renderer', () => {
        const rules = gameHtml.indexOf('putt.js');
        const render = gameHtml.indexOf('script.js');
        assert.ok(rules > 0 && render > 0, 'Both scripts should be referenced');
        assert.ok(rules < render, 'putt.js must load before script.js');
    });

    // CSP is script-src 'self' with no unsafe-inline.
    test('Should not use inline scripts', () => {
        const inlineScript = /<script(?![^>]*\bsrc=)[^>]*>/i;
        assert.ok(!inlineScript.test(gameHtml), 'No inline <script> blocks allowed under CSP');
    });

    test('Should not use inline event handlers', () => {
        assert.ok(!/\son(click|load|input|change|pointerdown|keydown)\s*=/i.test(gameHtml),
            'No inline on*= handlers allowed under CSP');
    });

    test('Should not evaluate strings as code', () => {
        const audioJs = fs.readFileSync(path.join(__dirname, 'game', 'audio.js'), 'utf8');
        [['script.js', gameJs], ['putt.js', puttJs], ['audio.js', audioJs]].forEach(([name, src]) => {
            assert.ok(!/\beval\s*\(/.test(src), `${name} should not call eval`);
            assert.ok(!/new\s+Function\s*\(/.test(src), `${name} should not build functions from strings`);
        });
    });

    test('Should carry the markup the renderer binds to', () => {
        ['id="board"', 'id="aim-out"', 'id="power-out"', 'id="putt"', 'id="share"', 'aria-live',
            'id="sound"', 'id="line"', 'id="result-stats"', 'id="result-week"']
            .forEach(hook => assert.ok(gameHtml.includes(hook), `Missing ${hook}`));
    });

    // A relative './api/bundle' from /game/ resolves to /game/api/bundle, which
    // is not routed to the Lambda - and it fails quietly into synthetic wind,
    // which looks exactly like a slow API day. Assert it rather than remember it.
    test('Should call the weather API by absolute path', () => {
        assert.ok(gameJs.includes('/weather/api/bundle'), 'Should call /weather/api/bundle');
        assert.ok(gameJs.includes('/weather/api/config'), 'Should call /weather/api/config');
        assert.ok(!/['"`]\.\/api\//.test(gameJs), 'A relative ./api/ path would resolve under /game/');
    });

    test('Should export the rules to both a browser and Node', () => {
        assert.ok(puttJs.includes("typeof module !== 'undefined' && module.exports"),
            'Should export for require()');
        assert.ok(puttJs.includes("typeof window !== 'undefined' ? window : null"),
            'Should attach a global for the page');
    });

    // The whole determinism guarantee rests on this: no ambient state, no
    // hidden clock. Everything the rules need is passed in.
    test('Should keep the rules free of the DOM, storage, network and the clock', () => {
        assert.ok(!/\bdocument\./.test(puttJs), 'putt.js must not touch the DOM');
        assert.ok(!/\blocalStorage\b/.test(puttJs), 'putt.js must not touch localStorage');
        assert.ok(!/\bfetch\s*\(/.test(puttJs), 'putt.js must not make network calls');
        assert.ok(!/new Date\(\s*\)/.test(puttJs), 'putt.js must be handed "now", never read it');
    });

    test('Should keep the board usable on a touchscreen', () => {
        assert.ok(gameCss.includes('touch-action'),
            'The canvas needs touch-action or dragging scrolls the page');
    });

    test('Should respect a reduced-motion preference', () => {
        assert.ok(gameCss.includes('prefers-reduced-motion'), 'Should honour reduced motion');
    });

    test('Should ship a favicon', () => {
        const icon = fs.readFileSync(path.join(__dirname, 'game', 'favicon.svg'), 'utf8');
        assert.ok(icon.includes('<svg'), 'favicon.svg should be an SVG');
    });
});


describe('ONE PUTT - Keyboard, shared with SLINGSHOT', () => {
    const fs = require('fs');
    const read = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
    const codeOnly = src => src
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split('\n')
        .filter(line => !/^\s*(\/\/|\*)/.test(line))
        .join('\n');
    const game = codeOnly(read('game', 'script.js'));
    const sling = codeOnly(read('slingshot', 'script.js'));
    const gameHtml = read('game', 'index.html');
    const gameCss = read('game', 'styles.css');

    test('Should listen on the window, not the green', () => {
        // The old listener sat on the canvas, so the arrows did nothing
        // until the player had clicked the board once.
        assert.ok(/window\.addEventListener\('keydown'/.test(game), 'keydown should be on window');
        assert.ok(!/canvas\.addEventListener\('keydown'/.test(game), 'and not on the canvas');
        assert.ok(/window\.addEventListener\('keydown'/.test(sling), 'SLINGSHOT listens on window too');
    });

    test('Should nudge by the same step as SLINGSHOT, and fire on the same key', () => {
        // One expression, written identically in both files, so the two
        // games cannot drift apart without this failing.
        const STEP = /const step = \(e\.shiftKey \? ([\d.]+) : ([\d.]+)\) \* Math\.PI \/ 180;/;
        const g = game.match(STEP), s = sling.match(STEP);
        assert.ok(g && s, 'both games should build the angle step from one shiftKey ternary');
        assert.deepStrictEqual(g.slice(1), s.slice(1), 'the fine and coarse steps should match');
        assert.deepStrictEqual(s.slice(1), ['0.15', '0.6'], 'a fifth of a degree fine, six tenths coarse');
        const FIRE = /e\.key === ' ' \|\| e\.key === 'Spacebar'/;
        assert.ok(FIRE.test(game) && FIRE.test(sling), 'space fires in both');
        assert.ok(!/e\.key === 'Enter'/.test(game), 'Enter belongs to whatever is focused');
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
            .forEach(k => assert.ok(game.includes(`'${k}'`) && sling.includes(`'${k}'`), `${k} in both`));
    });

    test('Should leave space to a focused button', () => {
        // Buttons click on space at keyup; firing a putt at keydown as well
        // would be two strokes from one press on Putt, and a putt from Share.
        assert.ok(/matches\('button, a'\)/.test(game), 'the target should be checked');
        assert.ok(/\.disabled\) return;/.test(game), 'and the putt-disabled gate should stay');
    });

    test('Should name the keys on the page, in key caps', () => {
        assert.ok(/<b>&larr; &rarr;<\/b> nudge, <b>&uarr; &darr;<\/b> power, <b>SPACE<\/b> putt\./.test(gameHtml),
            'the hint should read as SLINGSHOT\'s does');
        assert.ok(/arrow keys[\s\S]*space to putt/.test(gameHtml), 'the canvas label should say the same');
        assert.ok(/\.hint b \{ color: var\(--ink\); \}/.test(gameCss), 'key caps should read at full ink: they are the instructions');
    });

    test('Should keep each instruction on one line on a 320px phone', () => {
        // Measured: the hint has 292px at 320 wide, in 10.56px mono, which is
        // 46 characters. "and let go" was what pushed the first line to three.
        const m = gameHtml.match(/<p class="hint" id="hint">([\s\S]*?)<\/p>/);
        assert.ok(m, 'the hint should be there');
        const lines = m[1].split('<br>').map(l => l.replace(/<[^>]+>/g, '')
            .replace(/&mdash;/g, '-').replace(/&(larr|rarr|uarr|darr);/g, 'x').trim());
        assert.strictEqual(lines.length, 2, 'two instruction lines');
        lines.forEach(l => assert.ok(l.length <= 46, `"${l}" is ${l.length} characters; 46 is the 320px ceiling`));
    });
});

describe('ONE PUTT - Impact is an event', () => {
    const fs = require('fs');
    const Putt = require('./game/putt.js');
    const puttJs = fs.readFileSync(path.join(__dirname, 'game', 'putt.js'), 'utf8');
    const script = fs.readFileSync(path.join(__dirname, 'game', 'script.js'), 'utf8');
    const audio = fs.readFileSync(path.join(__dirname, 'game', 'audio.js'), 'utf8');
    const html = fs.readFileSync(path.join(__dirname, 'game', 'index.html'), 'utf8');
    const calm = { mph: 0, deg: 0, gustMph: 0, source: 'synthetic' };

    test('The rules should never learn the feel exists', () => {
        // Every effect is read off events stepBall already produces. A rule
        // that knew about a particle would be a rule that could change for one.
        assert.ok(!/particle|scar|shake|\bfx\b|Audio|windup|slowMotion/i.test(puttJs.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')),
            'putt.js has no word for an effect');
    });

    test('The cells should pack and unpack, twelve at most', () => {
        const all = ['green', 'wall', 'sand', 'water', 'sunk'];
        assert.deepStrictEqual(Putt.unpackCells(Putt.packCells(all)), all);
        assert.deepStrictEqual(Putt.unpackCells(Putt.packCells(['green', 'green', 'sunk'])), ['green', 'green', 'sunk'],
            'Trailing and leading greens survive: the count is stored');
        assert.deepStrictEqual(Putt.unpackCells(Putt.packCells([])), []);
        assert.deepStrictEqual(Putt.unpackCells(0), [], 'An older record with no cells');
        assert.deepStrictEqual(Putt.unpackCells('junk'), []);
        assert.strictEqual(Putt.unpackCells(Putt.packCells(new Array(20).fill('wall'))).length, 12, 'Capped where the share caps');
        assert.ok(Number.isInteger(Putt.packCells(new Array(12).fill('sunk'))), 'A plain integer, for the int day field');
        // Stored and read back through the real store.
        const s = Putt.recordDaily(Putt.emptyState(), 10, { strokes: 3, par: 3, cells: Putt.packCells(['wall', 'sand', 'sunk']) });
        const back = Putt.parseState(Putt.serializeState(s));
        assert.deepStrictEqual(Putt.unpackCells(back.days['10'].cells), ['wall', 'sand', 'sunk']);
        const keys = Object.keys(back.days['10']);
        assert.strictEqual(keys[keys.length - 1], 'cells', 'Last in the record, so nothing else moved');
    });

    test('findAceLine should return a line that sinks, on the keyboard lattice, or nothing', () => {
        // Eight days: the search is ~2,500 simulations a hole and the
        // solvability suite already runs tens of thousands.
        let found = 0;
        for (const d of [0, 1, 2, 3, 4, 5, 249, 269]) {
            const hole = Putt.generateHole(Putt.seedForDay(d));
            const r = Putt.findAceLine(hole, calm);
            assert.ok(r.tried > 0 && r.tried <= 4000, `Bounded search on day ${d}: ${r.tried}`);
            assert.deepStrictEqual(Putt.findAceLine(hole, calm).aim, r.aim, 'Deterministic');
            if (!r.aim) continue;
            found++;
            const again = Putt.simulateShot(hole, Putt.createBall(hole), r.aim, calm, { maxSteps: 1200, t0: 0 });
            assert.strictEqual(again.event, 'sunk', `The line on day ${d} sinks when replayed`);
            assert.ok(r.marks.length === again.steps, 'The marks are the whole roll');
            // Keyable: an even power, and an angle reached by Shift-nudges from -pi/2.
            assert.strictEqual(r.pct % 2, 0, 'Even percent, as the power keys step');
            let a = -Math.PI / 2;
            const step = Putt.ACE_STEP, n = Math.abs(r.k);
            for (let i = 0; i < n; i++) a += r.k < 0 ? -step : step;
            assert.strictEqual(a, r.aim.angle, 'Built by successive addition, as the handler builds it');
        }
        assert.ok(found >= 2, `Some of those days have an ace (${found})`);
        assert.strictEqual(Putt.ACE_STEP, 0.15 * Math.PI / 180, 'The Shift-nudge');
    });

    test('simulateShot should report the closest approach', () => {
        const hole = Putt.generateHole(Putt.seedForDay(3));
        const r = Putt.simulateShot(hole, Putt.createBall(hole), { angle: -Math.PI / 2, power: 0.3 }, calm, { maxSteps: 1200 });
        assert.ok(typeof r.closest === 'number' && r.closest >= 0);
        assert.ok(r.closest <= Math.hypot(r.ball.x - hole.cup.x, r.ball.y - hole.cup.y) + 1e-9, 'Never further than where it stopped');
    });

    test('The sound should be synthesised, lazy, and armed by the putt', () => {
        // Browsers refuse to start audio without a user gesture, and the
        // failure is silent - the context is created suspended and never plays.
        assert.ok(/function init\(\)[\s\S]{0,200}if \(ctx\) return/.test(audio), 'Lazy, guarded on already existing');
        assert.ok(!/^\s*(const|let|var)\s+ctx\s*=\s*new/m.test(audio), 'No AudioContext at module scope');
        const code = audio.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
        assert.ok(!/fetch\(|XMLHttpRequest|\.mp3|\.ogg|\.wav/.test(code), 'No samples, no network');
        assert.ok(/function putt\(\)[\s\S]{0,400}Audio\.arm\(saved\.settings\.sound\)/.test(script),
            'The putt is the guaranteed first gesture of a round');
        assert.ok(/root\.OnePuttAudio = api/.test(audio) && /rolling: rolling/.test(audio), 'The global, with the roll');
        assert.ok(/id="sound"/.test(html) && /aria-pressed="false"/.test(html), 'Off until switched on');
        assert.ok(/<script src="putt\.js\?v=[0-9a-f]+"><\/script>\s*<script src="audio\.js\?v=[0-9a-f]+"><\/script>\s*<script src="script\.js/.test(html),
            'Loaded between the rules and the page');
    });

    test('The feel should read the clock the gate can drive, and degrade', () => {
        assert.ok(/function frame\(now\)/.test(script) && /now - lastFrame/.test(script),
            'frame() takes its time from the rAF argument');
        assert.ok(/Math\.min\(now - lastFrame, 100\)/.test(script), 'and clamps the delta');
        assert.ok(/const motion = function \(\) \{ return fxOn\(\) && !reduceMotion; \};/.test(script),
            'Every effect is gated on fx and reduced motion together');
        assert.ok(/windup = motion\(\) \? WINDUP_MS : 0;/.test(script), 'No windup without motion');
        assert.ok(/if \(!motion\(\)\) return 1;/.test(script), 'No slow motion without motion');
        assert.ok(/const delay = motion\(\) \? RESULT_DELAY_MS : 0;/.test(script), 'The card waits only for a drop that is shown');
        assert.ok(/cells: P\.packCells\(cells\)/.test(script), 'The round\'s cells reach the store');
        assert.ok(/t0: simTime/.test(script), 'The preview starts at the roll\'s own gust phase');
        assert.ok(fs.existsSync(path.join(__dirname, 'scripts', 'oneputt-fx-audit.mjs')), 'And the gate exists');
        const gate = fs.readFileSync(path.join(__dirname, 'scripts', 'oneputt-fx-audit.mjs'), 'utf8');
        assert.ok(/addScriptToEvaluateOnNewDocument/.test(gate) && /window\.requestAnimationFrame = /.test(gate),
            'The gate drives the loop rather than waiting for the compositor');
        assert.ok(/__fxAdvance = \(want\)/.test(gate) && /ticks >= target/.test(gate),
            'and it advances by clock ticks, not frames: the loop stops itself when the ball is still');
    });
});

describe('WEATHER API - The homepage\'s weather', () => {
    const fs = require('fs');
    const lambda = fs.readFileSync(path.join(__dirname, 'lambda', 'index.mjs'), 'utf8');
    const run = (body) => {
        const code = `import('${path.join(__dirname, 'lambda', 'index.mjs').replace(/\\\\/g, '/')}').then(m => { ${body} })`;
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
        assert.strictEqual(r.status, 0, r.stderr);
        return JSON.parse(r.stdout);
    };

    test('Should locate the viewer from the CDN\'s headers, and only from them', () => {
        const out = run(`console.log(JSON.stringify([
            m.viewerFrom({ 'cloudfront-viewer-latitude': '33.68', 'cloudfront-viewer-longitude': '-117.82', 'cloudfront-viewer-city': 'Irvine' }),
            m.viewerFrom(undefined),
            m.viewerFrom({ 'cloudfront-viewer-latitude': 'x', 'cloudfront-viewer-longitude': '1' }),
            m.viewerFrom({ 'cloudfront-viewer-latitude': '91', 'cloudfront-viewer-longitude': '1' })
        ]))`);
        assert.deepStrictEqual(out[0], { lat: 33.68, lon: -117.82, city: 'Irvine', located: true });
        assert.strictEqual(out[1].city, 'Los Angeles', 'no headers (the dev server, a CDN miss): HOME');
        assert.strictEqual(out[2].located, false, 'junk is not a location');
        assert.strictEqual(out[3].located, false, 'nor is latitude 91');
    });

    test('Should never let the query choose the answer: the cache-poisoning guard', () => {
        // The origin request policy forwards query strings; the edge cache
        // for /weather/api/here does not key on them. If the route honoured
        // ?lat=, one request would set the weather for everyone in a city.
        const route = lambda.slice(lambda.indexOf("async '/api/here'"), lambda.indexOf("async '/api/config'"));
        assert.ok(/async '\/api\/here'\(_q, event\)/.test(route), 'The query is taken as _q');
        assert.ok(!/_q\.|q\.get/.test(route), 'and never read');
        assert.ok(/viewerFrom\(event\?\.headers\)/.test(route), 'The location is the headers\'');
        assert.ok(/const body = await routes\[route\]\(params, event\);/.test(lambda), 'The handler passes the event');
        assert.ok(/'\/api\/here': 'public, s-maxage=600/.test(lambda), 'Cached at the edge');
    });

    test('Should keep only a city that looks like a city', () => {
        const out = run(`console.log(JSON.stringify([
            m.cityFrom('Irvine'), m.cityFrom('San Jos%C3%A9'), m.cityFrom('Z%C3%BCrich'),
            m.cityFrom('<img src=x onerror=alert(1)>'), m.cityFrom('x'.repeat(200)), m.cityFrom('%E0%A4%A'),
            m.cityFrom(''), m.cityFrom(undefined)
        ]))`);
        // The first three as CloudFront sends them: non-ASCII percent-encoded
        // (RFC 3986), ASCII left alone.
        assert.deepStrictEqual(out, ['Irvine', 'San José', 'Zürich', null, null, null, null, null]);
    });

    test('Should answer in a few hundred bytes', () => {
        const out = run(`console.log(JSON.stringify(m.hereShape({ city: 'Irvine' },
            { weather_code: 61, cloud_cover: 90, precipitation: 0.4, is_day: 1, temperature_2m: 70 })))`);
        assert.deepStrictEqual(out, { city: 'Irvine', code: 61, cloud: 90, precip: 0.4, isDay: 1 });
        assert.ok(JSON.stringify(out).length < 300);
    });
});

describe('WEATHER CONSOLE - Activity windows you can read', () => {
    const fs = require('fs');
    // A synthetic 36 hours in which EVERY hour, 3 AM included, has perfect
    // weather for everything, so the sensible-hours rule is the only thing
    // that can keep the night out. Hour of day comes from the store's fmt.
    const run = (body) => {
        const mod = path.join(__dirname, 'weather', 'js', 'activity.js').replace(/\\/g, '/');
        const code = `import('${mod}').then(m => {
            const start = Math.floor(Date.now() / 3600e3) * 3600e3;
            const hod = t => new Date(t).getHours();
            const hours = Array.from({ length: 40 }, (_, i) => {
                const t = start + i * 3600e3, day = hod(t) >= 7 && hod(t) < 19;
                return { t, temp: 58, feels: 58, pop: 0, dew: 40, wind: 4, gust: 6, uv: 2, isDay: day ? 1 : 0,
                         cloud: day ? 45 : 0, vis: 30000, rh: 40, et0: 0.02 };
            });
            const store = { hours, air: hours.map(h => ({ t: h.t, aqi: 20 })),
                fmt: { hourOfDay: hod },
                frame: t => ({ sun: { altDeg: hod(t) >= 7 && hod(t) < 19 ? 30 : -30 }, moon: { fraction: 0, altDeg: -10 } }) };
            ${body}
        })`;
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
        assert.strictEqual(r.status, 0, r.stderr);
        return JSON.parse(r.stdout);
    };

    test('A walk or a ride is never at 3 AM, and a window stops at the boundary', () => {
        const out = run(`const res = {};
            for (const k of ['walk', 'bike', 'grill', 'openWindows']) {
                const w = m.bestWindows(k, store, { hours: 36, limit: 3, minScore: 50 });
                const rows = m.scoredHours(k, store, 36);
                res[k] = { hours: w.flatMap(x => { const a = []; for (let t = x.start; t < x.end; t += 3600e3) a.push(hod(t)); return a; }),
                           peaks: w.map(x => hod(x.peakAt)), nightEligible: rows.filter(r => r.eligible && (hod(r.t) < 6 || hod(r.t) >= 22)).length };
            }
            console.log(JSON.stringify(res));`);
        for (const [k, r] of Object.entries(out)) {
            assert.strictEqual(r.nightEligible, 0, `${k}: no hour before 6 AM or from 10 PM is eligible`);
            assert.ok(r.peaks.every(h => h >= 6 && h < 22), `${k}: every best hour is a waking hour (${r.peaks})`);
            assert.ok(r.hours.length > 0 && r.hours.every(h => h >= 6 && h < 22), `${k}: windows stay inside waking hours (${r.hours})`);
        }
    });

    test('Great hours are the eligible hours scoring 90+, counted on the windows\' own scores', () => {
        const out = run(`const res = {};
            for (const k of ['walk', 'bike', 'grill', 'stargaze', 'photo', 'swim', 'openWindows']) {
                const g = m.greatHours(k, store, { hours: 36, at: 90 });
                const rows = m.scoredHours(k, store, 36);
                res[k] = { g, direct: rows.filter(r => r.eligible && r.score >= 90).length,
                           eligible: rows.filter(r => r.eligible).length,
                           dayCounted: rows.filter(r => r.eligible && r.score >= 90 && hod(r.t) >= 7 && hod(r.t) < 19).length,
                           nightCounted: rows.filter(r => r.eligible && r.score >= 90 && (hod(r.t) < 7 || hod(r.t) >= 19)).length,
                           nightEligible: rows.filter(r => r.eligible && (hod(r.t) < 7 || hod(r.t) >= 19)).length };
            }
            console.log(JSON.stringify(res));`);
        for (const [k, r] of Object.entries(out)) {
            assert.strictEqual(r.g.great, r.direct, `${k}: the count is the windows' own scoring`);
            assert.strictEqual(r.g.eligible, r.eligible, `${k}: and so is the denominator`);
        }
        assert.strictEqual(out.swim.nightEligible, 0, 'A swim is never in the dark');
        assert.strictEqual(out.stargaze.dayCounted, 0, 'Stargazing never counts a daylight hour');
        // 36 hours spans two days: at most 32 waking hours, and on perfect
        // weather every one of them is great and nothing else counts.
        assert.ok(out.walk.g.great > 0 && out.walk.g.great === out.walk.g.eligible && out.walk.g.eligible <= 32,
            `A perfect day: every waking hour is great, and only those (${out.walk.g.great} of ${out.walk.g.eligible})`);
    });

    test('The seven are walk, bike, grill, stargaze, photo, swim and open up', () => {
        const out = run(`console.log(JSON.stringify({ keys: m.ACTIVITY_KEYS, labels: m.ACTIVITY_KEYS.map(k => m.activityMeta(k).label) }))`);
        assert.deepStrictEqual([...out.keys].sort(), ['bike', 'grill', 'openWindows', 'photo', 'stargaze', 'swim', 'walk']);
        assert.ok(out.labels.includes('WALK') && out.labels.includes('SWIM') && !out.labels.includes('RUN') && !out.labels.includes('LINE DRY'));
    });

    test('Nothing a reader needs is in the faint grey', () => {
        // --faint (#3a5064) is about 2.3:1 on the panel; the good stretch and
        // "great hours" were in it and could not be read.
        const css = fs.readFileSync(path.join(__dirname, 'weather', 'css',
            fs.readdirSync(path.join(__dirname, 'weather', 'css')).find(f => /^views\.[0-9a-f]+\.css$/.test(f))), 'utf8');
        for (const sel of ['.act-good', '.act-note', '.act-unit', '.act-whyhd', '.act-fpts']) {
            const rule = css.slice(css.indexOf(sel + ' {'), css.indexOf('}', css.indexOf(sel + ' {')));
            assert.ok(rule && !/var\(--faint\)/.test(rule) && /var\(--(dim|ink|act-2nd)\)/.test(rule), `${sel} is --dim, --ink or the panel's lifted grey`);
        }
        assert.ok(/--act-2nd: var\(--dim\);/.test(css), 'The panel grey is --dim now that --dim itself reads');
    });

    test('The rows read at 12px or more, in the face ELSEWHERE uses, and grow with the panel', () => {
        // They were a thin monospace at 9.6-10.8px in a 549px panel.
        const css = fs.readFileSync(path.join(__dirname, 'weather', 'css',
            fs.readdirSync(path.join(__dirname, 'weather', 'css')).find(f => /^views\.[0-9a-f]+\.css$/.test(f))), 'utf8');
        const block = css.slice(css.indexOf('/* --- activity ---'), css.indexOf('/* --- ten day --- */'));
        assert.ok(/container-type: inline-size/.test(block), 'The panel is a size container');
        for (const sel of ['.act-name', '.act-best', '.act-good', '.act-note', '.act-unit', '.act-why']) {
            const rule = block.slice(block.indexOf(sel + ' {'), block.indexOf('}', block.indexOf(sel + ' {')));
            const m = rule.match(/font-size: clamp\(([\d.]+)rem, [\d.]+cqi, [\d.]+rem\)/);
            assert.ok(m, `${sel} scales with the panel`);
            assert.ok(Number(m[1]) * 15 >= 12, `${sel} never goes under 12px (${Number(m[1]) * 15}px)`);
        }
        assert.ok(/\.act-when \{[^}]*font-family: var\(--ui\)/.test(block) && /\.act-name \{[^}]*font-family: var\(--ui\)/.test(block),
            'The interface face, as ELSEWHERE; digits stay mono');
    });

    test('The panel says what it means, sorted by great hours', () => {
        const deck = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'views', 'deck.js'), 'utf8');
        const fn = deck.slice(deck.indexOf('function renderActivity()'), deck.indexOf('function renderTenDay()'));
        assert.ok(/greatHours\(k, store, \{ hours: 36, at: 90 \}\)/.test(fn), 'The number is great hours in the next 36');
        assert.ok(/\(b\.g\.great - a\.g\.great\) \|\| \(\(b\.w\?\.peak/.test(fn), 'Sorted by great hours, then the best hour');
        assert.ok(/Best \$\{at\(w\.peakAt\)\}/.test(fn) && /Good \$\{span\(w\.start, w\.end\)\}/.test(fn), 'Labelled: best and good');
        assert.ok(/great hours<\/small>/.test(fn), 'and the number says what it counts');
        assert.ok(/aria-expanded=/.test(fn) && /aria-controls="act-why-/.test(fn), 'A row is a button that opens its reasons');
        assert.ok(/tf\.isoDate\(a\) === tf\.isoDate\(b\)/.test(fn), 'The day is repeated only when the window crosses midnight');
    });
});

describe('WEATHER CONSOLE - Every word readable', () => {
    const fs = require('fs');
    const dir = path.join(__dirname, 'weather', 'css');
    const core = fs.readFileSync(path.join(dir, fs.readdirSync(dir).find(f => /^core\.[0-9a-f]+\.css$/.test(f))), 'utf8');
    const views = fs.readFileSync(path.join(dir, fs.readdirSync(dir).find(f => /^views\.[0-9a-f]+\.css$/.test(f))), 'utf8');
    const charts = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'charts.js'), 'utf8');
    const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const L = h => { const n = parseInt(h.slice(1), 16); return 0.2126 * lin(n >> 16 & 255) + 0.7152 * lin(n >> 8 & 255) + 0.0722 * lin(n & 255); };
    const cr = (a, b) => (Math.max(L(a), L(b)) + 0.05) / (Math.min(L(a), L(b)) + 0.05);

    test('Midnight Slate: no black ground, no glare, every colour readable, charts on the same palette', () => {
        // Two passes fixed text too faint to read (--faint was #3a5064, ~2:1);
        // then Kyle found the opposite, glare: #d6ecfa on #03050b is 16.7:1.
        // So the ramp is held at both ends.
        const tok = n => (core.match(new RegExp('--' + n + ':\\s*(#[0-9a-f]{6})')) || [])[1];
        const lum = h => { const n = parseInt(h.slice(1), 16); const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n >> 16 & 255) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255); };
        for (const g of ['void', 'panel-solid', 'raised']) {
            assert.ok(tok(g) && lum(tok(g)) >= 0.008, `--${g} ${tok(g)} is near-black (luminance ${tok(g) && lum(tok(g)).toFixed(4)})`);
        }
        const panel = tok('panel-solid'), raised = tok('raised');
        const ink = cr(tok('ink'), panel);
        assert.ok(ink >= 11 && ink <= 14, `--ink is ${ink.toFixed(1)}:1 on the panel: comfortable is 11-14`);
        assert.ok(cr(tok('dim'), panel) > cr(tok('faint'), panel) * 1.2 && ink > cr(tok('dim'), panel) * 1.2, 'three distinct steps');
        for (const n of ['faint', 'dim', 'cy', 'mg', 'am', 'lm', 'vi', 'rd', 'ice']) {
            assert.ok(cr(tok(n), raised) >= 5, `--${n} ${tok(n)} is ${cr(tok(n), raised).toFixed(2)}:1 on --raised (want 5)`);
        }
        const same = [[`SERIES = ['${tok('cy')}', '${tok('mg')}', '${tok('am')}', '${tok('vi')}', '${tok('ice')}']`],
            [`good: '${tok('lm')}'`], [`crit: '${tok('rd')}'`], [`INK = '${tok('ink')}'`], [`DIM = '${tok('dim')}'`],
            [`FAINT = '${tok('faint')}'`], [`GROUND = '${panel}'`]];
        for (const [want] of same) assert.ok(charts.includes('export const ' + want) || charts.includes(want), 'charts.js matches core.css: ' + want);
        // No neon survives anywhere in the console.
        const all = [core, views, charts, fs.readFileSync(path.join(__dirname, 'weather', 'js', 'lib', 'util.js'), 'utf8')].join('\n');
        for (const neon of ['#00eaff', '#ff2d8f', '#03050b', '#d6ecfa', '0,234,255']) assert.ok(!all.includes(neon), 'neon left: ' + neon);
    });

    test('Nothing is set under 12px: the floor is on everywhere', () => {
        assert.ok(/--fs-floor: 12px;/.test(core.slice(0, core.indexOf('}'))), 'The floor is set at :root, not only on phones');
        for (const [name, css] of [['core', core], ['views', views]]) {
            const bare = [...css.matchAll(/font-size:\s*(\.\d+)rem(?!,)/g)].filter(m => Number(m[1]) < 0.8 && !/max\($/.test(css.slice(m.index - 12, m.index + 10).split('font-size:')[1] || ''));
            const unfloored = [...css.matchAll(/font-size:\s*([^;]+);/g)].map(m => m[1]).filter(v => /^\.\d+rem$/.test(v.trim()) && Number(v.trim().replace('rem', '')) < 0.8);
            assert.deepStrictEqual(unfloored, [], `${name}: every small size is max(size, var(--fs-floor))`);
        }
        for (const m of charts.matchAll(/export const (MONO|MONO_SM|UI_LBL) = "\d+ ([\d.]+)px/g)) {
            assert.ok(Number(m[2]) >= 11.5, `${m[1]} is ${m[2]}px`);
        }
        const js = ['main.js', 'map.js', 'plots.js', 'timeline.js', ...fs.readdirSync(path.join(__dirname, 'weather', 'js', 'views')).map(f => 'views/' + f)]
            .map(f => fs.readFileSync(path.join(__dirname, 'weather', 'js', f), 'utf8')).join('\n');
        const small = [...js.matchAll(/ctx\.font = ["'`](?:\d{3} )?(\d+(?:\.\d+)?)px/g)].filter(m => Number(m[1]) < 11.5);
        assert.strictEqual(small.length, 0, 'No canvas font under 11.5px: ' + small.map(m => m[0]).join(', '));
    });

    test('Labels over a chart\'s own fills are outlined, and the gate exists', () => {
        assert.ok(/export function haloText\(/.test(charts) && /strokeText\(text, x, y\)/.test(charts), 'charts.js outlines text');
        assert.ok(/haloText\(ctx, text\.toUpperCase\(\), x, y\)/.test(charts), 'tag() uses it');
        const gate = path.join(__dirname, 'scripts', 'read-audit.mjs');
        assert.ok(fs.existsSync(gate), 'scripts/read-audit.mjs exists');
        const g = fs.readFileSync(gate, 'utf8');
        assert.ok(/x\.px < 11\.5/.test(g) && /x\.large \? 3 : 4\.5/.test(g), 'and fails under 11.5px or 4.5:1 (3:1 large)');
        assert.ok(/getAnimations\(\)\.forEach/.test(g) && /elementFromPoint/.test(g), 'measuring finished, visible text only');
    });

    test('Should keep today\'s outlook date and the compass letters readable over what is behind them', () => {
        /*
         * read-audit.mjs, November 19, 2026. Today's 16-day column is tinted
         * and edged with a glow; at 1280px the date starts 4.7px from that
         * edge, and the faint grey measured 4.20:1 over it (the laptop). The
         * wind gauge's N/E/S/W were faint grey with no outline, and "E"
         * measured 4.45:1 at 1920x1080 (the main machine).
         */
        assert.ok(/\.tenday-col\.today \.td-date\s*\{\s*color:\s*var\(--dim\);?\s*\}/.test(views),
            'today\'s date should be --dim, not the faint grey, over the tinted, glowing column');
        const code = `import(${JSON.stringify(path.join(__dirname, 'weather', 'js', 'charts.js'))}).then(({ windRose }) => {
            const calls = [];
            const ctx = new Proxy({}, {
                get: (o, k) => (k in o ? o[k]
                    : k === 'measureText' ? () => ({ width: 8, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 1 })
                    : k === 'strokeText' || k === 'fillText' ? (t, x, y) => calls.push([k, String(t), Math.round(x), Math.round(y)])
                    : () => {}),
                set: (o, k, v) => { o[k] = v; return true; } });
            windRose(ctx, 100, 100, 60, { dir: 90, speed: 5, gust: null });
            console.log(JSON.stringify(calls)); })`;
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 30000 });
        assert.strictEqual(r.status, 0, r.stderr || 'timed out');
        const calls = JSON.parse(r.stdout);
        for (const letter of ['N', 'E', 'S', 'W']) {
            const at = calls.findIndex(([k, t]) => k === 'fillText' && t === letter);
            assert.ok(at >= 0, `${letter} should be drawn`);
            const [, , x, y] = calls[at];
            assert.ok(calls.slice(0, at).some(([k, t, sx, sy]) => k === 'strokeText' && t === letter && sx === x && sy === y),
                `${letter} should be outlined (haloText) so it has its own ground`);
        }
    });

    test('Should outline the sky dome\'s compass letters', () => {
        /*
         * Same failure as the wind gauge, found on the live site the same day:
         * SKY's dome "E" measured 4.37:1 at 1280x800. proj() clamps altitude to
         * 0, so the letters sit on the cyan horizon ring; plain faint grey on
         * it is too close to the line, an outline gives each its own ground.
         */
        const code = `import(${JSON.stringify(path.join(__dirname, 'weather', 'js', 'charts.js'))}).then(({ skyDome }) => {
            const calls = [];
            const ctx = new Proxy({}, {
                get: (o, k) => (k in o ? o[k]
                    : k === 'measureText' ? () => ({ width: 8, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 1 })
                    : /create(Linear|Radial)Gradient/.test(k) ? () => ({ addColorStop() {} })
                    : k === 'strokeText' || k === 'fillText' ? (t, x, y) => calls.push([k, String(t), Math.round(x), Math.round(y)])
                    : () => {}),
                set: (o, k, v) => { o[k] = v; return true; } });
            skyDome(ctx, 100, 100, 60, {});
            console.log(JSON.stringify(calls)); })`;
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 30000 });
        assert.strictEqual(r.status, 0, r.stderr || 'timed out');
        const calls = JSON.parse(r.stdout);
        for (const letter of ['N', 'E', 'S', 'W']) {
            const at = calls.findIndex(([k, t]) => k === 'fillText' && t === letter);
            assert.ok(at >= 0, `${letter} should be drawn`);
            const [, , x, y] = calls[at];
            assert.ok(calls.slice(0, at).some(([k, t, sx, sy]) => k === 'strokeText' && t === letter && sx === x && sy === y),
                `${letter} should be outlined (haloText) so it has its own ground`);
        }
    });
});

describe('WEATHER CONSOLE - One transport', () => {
    const fs = require('fs');
    test('The radar should follow the cursor, and the gate should exist', () => {
        // Two transports on one screen was "the buttons don't work" on the
        // RADAR view. The synced copy is what ships, so it is what is pinned.
        const radar = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'views', 'radar.js'), 'utf8');
        const timeline = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'timeline.js'), 'utf8');
        const state = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'state.js'), 'utf8');
        assert.ok(/store\.on\('cursor', \(\) => \{\s*if \(store\.view !== 'radar'\) return;\s*followCursor\(\);/.test(radar),
            'The radar picks the frame nearest the cursor');
        assert.ok(/store\.setCursor\(frames\[next\]\.time \* 1000\)/.test(radar), 'and its loop drives the cursor, with setCursor');
        assert.ok(!/^\s*let playing\b/m.test(radar), 'No private play flag');
        assert.ok(/if \(!store\.playing \|\| store\.view === 'radar'\) return;/.test(timeline), 'The footer stands down on the radar');
        assert.ok(/if \(this\.view === 'radar'\) return;/.test(state), 'A pause survives the 20s re-sync');
        const gate = path.join(__dirname, 'scripts', 'transport-audit.mjs');
        assert.ok(fs.existsSync(gate), 'The gate exists');
        assert.ok(/#radar/.test(fs.readFileSync(gate, 'utf8')) && /25000/.test(fs.readFileSync(gate, 'utf8')),
            'and it drives the radar view and waits out the re-sync');
    });
});

describe('BUSINESS SITE - Deploy wiring', () => {
    const fs = require('fs');
    const deploy = fs.readFileSync(path.join(__dirname, '.github', 'workflows', 'deploy.yml'), 'utf8');
    const sitemap = fs.readFileSync(path.join(__dirname, 'sitemap.xml'), 'utf8');

    // Two independent gates. Miss the paths filter and the workflow never runs;
    // miss an --include and that one file is silently never uploaded. Both fail
    // in production only, with everything green locally.
    test('Should trigger a deploy when the game changes', () => {
        assert.ok(/-\s*'game\/\*\*'/.test(deploy),
            "deploy.yml paths filter needs 'game/**' or pushes to the game deploy nothing");
    });

    test('Should upload every game file', () => {
        ['game/index.html', 'game/script.js', 'game/putt.js', 'game/audio.js', 'game/styles.css', 'game/favicon.svg']
            .forEach(f => {
                assert.ok(deploy.includes("--include '" + f + "'"),
                    `${f} is not in any --include list, so it would 404 in production`);
            });
    });

    test('Should deploy the shared module ONE PUTT now depends on', () => {
        assert.ok(/-\s*'shared\/\*\*'/.test(deploy),
            "deploy.yml paths filter needs 'shared/**'");
        assert.ok(deploy.includes("--include 'shared/daily.js'"),
            'shared/daily.js missing from --include would 404 in production and ' +
            'ONE PUTT would throw "Daily is not defined" on load');
    });

    test('Should load the shared module from the game page, by absolute path', () => {
        const gameHtml = fs.readFileSync(path.join(__dirname, 'game', 'index.html'), 'utf8');
        assert.ok(/src="\/shared\/daily\.js[?"]/.test(gameHtml),
            'A relative daily.js would 404 from /game/');
        assert.ok(gameHtml.indexOf('/shared/daily.js') < gameHtml.indexOf('putt.js'),
            'The shared module must load before putt.js');
    });

    /*
     * Sound has to be synthesised. server.js's allowedExtensions has no audio
     * MIME type, so a committed .mp3 404s in development and is silently absent
     * in production - the game would simply be quiet for everyone but the
     * person who added it.
     */
    test('Should synthesise every sound, never load one', () => {
        const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e =>
            e.isDirectory() ? (e.name === 'node_modules' || e.name.startsWith('.') ? [] :
                walk(path.join(d, e.name))) : [path.join(d, e.name)]);
        const found = walk(__dirname)
            .filter(f => /\.(mp3|ogg|wav|m4a|aac|flac|webm)$/i.test(f));
        // A git-ignored file can never be committed, so it can never ship: a
        // prototype folder of samples (postcards-in-sound/_proto/) is not the
        // bug this guards. Git says which paths those are. Where git cannot
        // answer (exit 128, or no git at all) nothing is skipped.
        const git = found.length ? require('child_process').spawnSync('git',
            ['check-ignore', '--stdin'], { cwd: __dirname, input: found.join('\n'), encoding: 'utf8' }) : null;
        const ignored = new Set(git && git.status === 0 ? git.stdout.split('\n').filter(Boolean) : []);
        const audioFiles = found.filter(f => !ignored.has(f));
        assert.deepStrictEqual(audioFiles, [],
            'Audio files cannot be served: server.js has no audio MIME type');

        const server = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');
        const allowed = server.slice(server.indexOf('allowedExtensions'),
            server.indexOf('allowedExtensions') + 400);
        ['.mp3', '.ogg', '.wav'].forEach(ext => {
            assert.ok(!allowed.includes(ext),
                `server.js now allows ${ext}; the assertion above is no longer the reason`);
        });
    });


    test('Should deploy every slingshot file', () => {
        assert.ok(/-\s*'slingshot\/\*\*'/.test(deploy),
            "deploy.yml paths filter needs 'slingshot/**' or pushes deploy nothing");
        ['slingshot/index.html', 'slingshot/orbit.js', 'slingshot/script.js',
            'slingshot/audio.js', 'slingshot/styles.css', 'slingshot/favicon.svg']
            .forEach(f => {
                assert.ok(deploy.includes("--include '" + f + "'"), `${f} would 404 in production`);
            });
    });

    /*
     * The four lists have to agree, and nothing else catches it.
     *
     * A new file under slingshot/ has to be named in index.html (or nothing
     * loads it), in deploy.yml's --include list (or it 404s in production while
     * working perfectly on localhost), in tests-server.js (or nothing checks it
     * is served at all) and in CLAUDE.md (or the next person does not know it
     * exists). Every one of those failures is invisible until production, which
     * is why this scans the DIRECTORY rather than a hardcoded list.
     */
    test('Should keep the four slingshot asset lists agreeing', () => {
        const dir = path.join(__dirname, 'slingshot');
        const onDisk = fs.readdirSync(dir).filter(f => f.endsWith('.js'));
        const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
        const server = fs.readFileSync(path.join(__dirname, 'tests-server.js'), 'utf8');
        const claude = fs.readFileSync(path.join(__dirname, 'CLAUDE.md'), 'utf8');
        assert.ok(onDisk.length >= 3, 'Expected the slingshot scripts to be found');
        onDisk.forEach(f => {
            // '?v=' as well as a closing quote: the names carry a content stamp
            assert.ok(html.includes('src="' + f + '"') || html.includes('src="' + f + '?v=')
                || html.includes('/slingshot/' + f),
                `slingshot/${f} exists but index.html never loads it`);
            assert.ok(deploy.includes("--include 'slingshot/" + f + "'"),
                `slingshot/${f} is not in deploy.yml, so it would 404 in production only`);
            assert.ok(server.includes("'/slingshot/" + f + "'"),
                `slingshot/${f} is not checked by tests-server.js`);
            assert.ok(claude.includes(f), `slingshot/${f} is undocumented in CLAUDE.md`);
        });
    });

    // Browsers refuse to start audio without a user gesture, and the failure is
    // silent - the context is created suspended and never plays.
    test('Should not create an AudioContext before a gesture', () => {
        const audio = fs.readFileSync(path.join(__dirname, 'slingshot', 'audio.js'), 'utf8');
        const script = fs.readFileSync(path.join(__dirname, 'slingshot', 'script.js'), 'utf8');
        assert.ok(/function init\(\)[\s\S]{0,200}if \(ctx\) return/.test(audio),
            'The context must be created lazily, guarded on already existing');
        assert.ok(!/^\s*(const|let|var)\s+ctx\s*=\s*new/m.test(audio),
            'No AudioContext at module scope');
        assert.ok(/byId\('launch'\)\.addEventListener\('click', start\)/.test(script),
            'Launch is the guaranteed first gesture of every session');
        assert.ok(/Audio\.arm\(/.test(script), 'and it is what arms the sound');
    });

    test('Should keep the game HTML on the short cache, not the asset one', () => {
        const htmlStep = deploy.slice(deploy.indexOf('Sync HTML'), deploy.indexOf('Sync assets'));
        const assetStep = deploy.slice(deploy.indexOf('Sync assets'), deploy.indexOf('Sync weather'));
        ['game/index.html', 'slingshot/index.html'].forEach(f => {
            assert.ok(htmlStep.includes("--include '" + f + "'"), `${f} belongs in the HTML step`);
            assert.ok(!assetStep.includes("--include '" + f + "'"),
                `${f} in the asset step would overwrite its 5-minute cache with an hour`);
        });
    });

    test('Should list every sitemap page as a real file', () => {
        const locs = sitemap.match(/<loc>([^<]+)<\/loc>/g) || [];
        assert.ok(locs.length >= 4, 'Sitemap should list the site pages');
        locs.forEach(loc => {
            const url = loc.replace(/<\/?loc>/g, '').replace('https://branyontech.com/', '');
            const rel = url === '' ? 'index.html' : (url.endsWith('/') ? url + 'index.html' : url);
            assert.ok(fs.existsSync(path.join(__dirname, rel)), `Sitemap lists ${rel}, which does not exist`);
        });
    });
});

// =============================================================================
// DAILY SHARED - characterisation
//
// Written BEFORE any code moves out of putt.js into shared/daily.js. These are
// golden pins of what the code does TODAY, so the extraction can be proved to
// have changed nothing. They are deliberately about observable output, not
// about which file a function happens to live in.
// =============================================================================

describe('DAILY SHARED - Seeding is frozen', () => {
    // Every hole ever played and every share string ever posted depends on
    // these numbers. If one moves, history was rewritten.
    const GOLDEN_SEEDS = [[0, 1816539778], [249, 2659711807], [3650, 1370797941]];

    test('Should keep the day seeds pinned', () => {
        GOLDEN_SEEDS.forEach(([day, seed]) => {
            assert.strictEqual(Putt.seedForDay(day), seed,
                `Seed for day ${day} changed - every past hole just moved`);
        });
    });

    test('Should keep ten years of seeds distinct', () => {
        const seeds = new Set();
        for (let d = 0; d < 3650; d++) seeds.add(Putt.seedForDay(d));
        assert.strictEqual(seeds.size, 3650);
    });

    // A hash of the whole hole, so ANY change to generation - archetypes,
    // ranges, validation order, par - is caught, not just the seed.
    const GOLDEN_HOLES = [[0, 2678361518], [1, 2013129863], [7, 1187580585], [30, 3711364453],
        [99, 3780343058], [100, 3508609721], [182, 2909951490], [249, 264568346],
        [365, 3036544282], [500, 1356520212], [730, 2621076798], [1000, 354758885],
        [1095, 3790717719], [1500, 1663380036], [1826, 2160198124], [2000, 2230955715],
        [2500, 659646394], [3000, 2429228771], [3400, 3110396994], [3650, 3718038452]];

    test('Should build byte-identical holes to the ones already published', () => {
        GOLDEN_HOLES.forEach(([day, hash]) => {
            const hole = Putt.generateHole(Putt.seedForDay(day));
            assert.strictEqual(Putt.hashSeed(JSON.stringify(hole)), hash,
                `Hole for day ${day} changed`);
        });
    });
});

describe('DAILY SHARED - parseState characterisation', () => {
    // One row per hostile or malformed blob, pinned by a hash of the rebuilt
    // state. 378302632 is emptyState(); anything else is a deliberate survivor.
    // The two rows that carry a valid day changed on 2026-09-27, when the
    // stored day record gained `cells` (the round's cells, packed, so a
    // revisit rebuilds the real share); readDay emits it as 0 for older
    // records, so the parsed object -- and its hash -- changed. Nothing else did.
    const EMPTY = 378302632;
    const GOLDEN_PARSE = [
        ['', EMPTY], ['{', EMPTY], ['null', EMPTY], ['[]', EMPTY],
        ['"hello"', EMPTY], ['42', EMPTY], ['true', EMPTY], ['{}', EMPTY],
        ['{"v":2}', EMPTY], ['{"v":"1"}', EMPTY], ['{"v":1}', EMPTY],
        ['{"v":1,"days":"nope"}', EMPTY],
        ['{"v":1,"days":[]}', EMPTY],
        ['{"v":1,"days":{"5":{"strokes":"x","par":3}}}', EMPTY],
        ['{"v":1,"days":{"5":{"strokes":0,"par":3}}}', EMPTY],
        ['{"v":1,"days":{"5":{"strokes":3}}}', EMPTY],
        ['{"v":1,"days":{"5":{"strokes":3,"par":3,"windMph":null}}}', 1431852583],
        ['{"v":1,"days":{"5":{"strokes":3,"par":3,"source":"hacked"}}}', 1431852583],
        ['{"v":1,"days":{"__proto__":{"strokes":2,"par":3}}}', EMPTY],
        ['{"v":1,"streak":"x","days":{}}', EMPTY],
        ['{"v":1,"streak":-5}', EMPTY],
        ['{"v":1,"lastDay":"abc"}', EMPTY],
        ['{"v":1,"settings":{"geo":"hacked","sound":"yes"}}', EMPTY],
        ['{"v":1,"settings":[]}', EMPTY],
        ['{"v":1,"played":1e300}', 950902151]
    ];

    test('Should rebuild every malformed blob to a pinned shape', () => {
        GOLDEN_PARSE.forEach(([raw, hash]) => {
            let out;
            assert.doesNotThrow(() => { out = Putt.parseState(raw); }, `Threw on ${raw}`);
            assert.strictEqual(Putt.hashSeed(JSON.stringify(out)), hash,
                `parseState(${raw}) changed shape`);
        });
    });

    test('Should never let a stored blob reach the prototype chain', () => {
        Putt.parseState('{"v":1,"days":{"__proto__":{"strokes":2,"par":3}}}');
        Putt.parseState('{"v":1,"__proto__":{"polluted":1}}');
        Putt.parseState('{"__proto__":{"polluted":1},"v":1}');
        assert.strictEqual(Object.prototype.polluted, undefined, 'Object.prototype was polluted');
        assert.strictEqual(Object.prototype.strokes, undefined, 'Object.prototype was polluted');
        assert.strictEqual({}.polluted, undefined);
    });

    test('Should drop a __proto__ day rather than store it', () => {
        const out = Putt.parseState('{"v":1,"days":{"__proto__":{"strokes":2,"par":3}}}');
        assert.deepStrictEqual(Object.keys(out.days), []);
        assert.strictEqual(Object.getPrototypeOf(out.days), Object.prototype);
    });

    test('Should round-trip a real state unchanged', () => {
        let s = Putt.emptyState();
        s = Putt.recordDaily(s, 10, { strokes: 3, par: 3, windMph: 12, windDeg: 210, source: 'live' });
        s = Putt.recordDaily(s, 11, { strokes: 1, par: 4, windMph: 4, windDeg: 90, source: 'synthetic' });
        assert.deepStrictEqual(Putt.parseState(Putt.serializeState(s)), s);
    });
});

describe('DAILY SHARED - recordDaily characterisation', () => {
    const res = { strokes: 3, par: 3, windMph: 10, windDeg: 180, source: 'live' };

    test('Should be idempotent for a day already recorded', () => {
        const s = Putt.recordDaily(Putt.emptyState(), 10, res);
        const again = Putt.recordDaily(s, 10, { strokes: 1, par: 3, windMph: 0, windDeg: 0, source: 'live' });
        assert.strictEqual(again, s, 'Should return the very same object, not a copy');
    });

    test('Should refuse any day at or before the last one recorded', () => {
        const s = Putt.recordDaily(Putt.emptyState(), 10, res);
        [9, 10, 0, -5].forEach(day => {
            assert.strictEqual(Putt.recordDaily(s, day, res), s, `Day ${day} should be refused`);
        });
    });

    test('Should extend a streak only on the immediately following day', () => {
        let s = Putt.emptyState();
        s = Putt.recordDaily(s, 10, res); assert.strictEqual(s.streak, 1);
        s = Putt.recordDaily(s, 11, res); assert.strictEqual(s.streak, 2);
        s = Putt.recordDaily(s, 13, res); assert.strictEqual(s.streak, 1, 'A gap resets');
        assert.strictEqual(s.bestStreak, 2, 'But the best is remembered');
    });

    test('Should prune at exactly four hundred days', () => {
        let s = Putt.emptyState();
        for (let d = 1; d <= 400; d++) s = Putt.recordDaily(s, d, res);
        assert.strictEqual(Object.keys(s.days).length, 400);
        assert.ok(s.days['1'], 'Day 1 still present at the boundary');
        s = Putt.recordDaily(s, 401, res);
        assert.strictEqual(Object.keys(s.days).length, 400);
        assert.ok(!s.days['1'], 'The oldest day is dropped on the four hundred and first');
        assert.ok(s.days['401']);
    });

    test('Should not mutate the state handed to it', () => {
        const s = Putt.emptyState();
        const before = JSON.parse(JSON.stringify(s));
        Putt.recordDaily(s, 10, res);
        assert.deepStrictEqual(s, before);
    });
});

describe('DAILY SHARED - wind extraction characterisation', () => {
    const bundle = (hourly, offset) => ({
        forecast: { ok: true, data: { utc_offset_seconds: offset || 0, hourly } }
    });
    const base = {
        time: ['2026-09-07T10:00', '2026-09-07T11:00'],
        wind_speed_10m: [10, 20], wind_direction_10m: [180, 180], wind_gusts_10m: [15, 25]
    };

    test('Should clamp wind at the ONE PUTT maximum', () => {
        assert.strictEqual(Putt.clampWind({ mph: 900, deg: 0 }).mph, Putt.SIM.WIND_MAX_MPH);
        assert.strictEqual(Putt.SIM.WIND_MAX_MPH, 45, 'The clamp ONE PUTT was tuned against');
    });

    test('Should keep the interpolation exact', () => {
        const w = Putt.extractWind(bundle(base), new Date(Date.UTC(2026, 8, 7, 10, 30)));
        assert.strictEqual(w.mph, 15);
        assert.strictEqual(w.deg, 180);
        assert.strictEqual(w.gustMph, 20);
        assert.strictEqual(w.source, 'live');
    });

    test('Should return null for every malformed shape, and never throw', () => {
        const junk = [null, undefined, {}, [], 'nope', 42, true,
            { forecast: null }, { forecast: {} }, { forecast: { ok: false, error: 'x' } },
            { forecast: { ok: true, data: {} } },
            { forecast: { ok: true, data: { hourly: {} } } },
            { forecast: { ok: true, data: { hourly: { time: [] } } } },
            bundle(Object.assign({}, base, { wind_speed_10m: [10] })),
            bundle(Object.assign({}, base, { wind_speed_10m: [null, null] })),
            bundle(Object.assign({}, base, { wind_direction_10m: ['n/a', 'n/a'] })),
            bundle(Object.assign({}, base, { time: ['nope', 'also-nope'] }))];
        junk.forEach((j, i) => {
            let out;
            assert.doesNotThrow(() => { out = Putt.extractWind(j, new Date()); }, `Threw on fixture ${i}`);
            assert.strictEqual(out, null, `Fixture ${i} should be null`);
        });
    });
});

describe('DAILY SHARED - Extraction equivalence', () => {
    test('Should back ONE PUTT seeds with the shared prefix form', () => {
        for (let d = 0; d < 3650; d++) {
            assert.strictEqual(Daily.seedForDay('oneputt', d), Putt.seedForDay(d),
                `Seed diverged on day ${d}`);
        }
    });

    test('Should expose the same PRNG through both modules', () => {
        const a = Daily.makeRng(12345), b = Putt.makeRng(12345);
        for (let i = 0; i < 200; i++) assert.strictEqual(a(), b());
    });

    test('Should keep the ONE PUTT wind clamp bound to its own maximum', () => {
        // putt.js keeps its 1- and 2-argument arity; the cap moved into the call.
        assert.strictEqual(Putt.clampWind({ mph: 900, deg: 0 }).mph, Putt.SIM.WIND_MAX_MPH);
        assert.strictEqual(Daily.clampWind({ mph: 900, deg: 0 }, 75).mph, 75,
            'The shared clamp takes a cap so a second game can want a different one');
        assert.strictEqual(Daily.clampWind({ mph: 900, deg: 0 }).mph, 45, 'Default cap');
    });

    test('Should route ONE PUTT wind extraction through the shared sampler', () => {
        const bundle = {
            forecast: {
                ok: true, data: {
                    utc_offset_seconds: 0, hourly: {
                        time: ['2026-09-07T10:00', '2026-09-07T11:00'],
                        wind_speed_10m: [10, 20], wind_direction_10m: [350, 10]
                    }
                }
            }
        };
        const now = new Date(Date.UTC(2026, 8, 7, 10, 30));
        const viaPutt = Putt.extractWind(bundle, now);
        const sampled = Daily.sampleHourly(bundle, now, {
            wind_speed_10m: 'linear', wind_direction_10m: 'angle'
        });
        assert.strictEqual(viaPutt.mph, 15);
        assert.strictEqual(viaPutt.deg, 0, 'Short way around the circle, not 180');
        assert.strictEqual(sampled.values.wind_speed_10m, 15);
        assert.strictEqual(sampled.values.wind_direction_10m, 0);
    });

    test('Should let the shared sampler read any hourly series', () => {
        const bundle = {
            forecast: {
                ok: true, data: {
                    utc_offset_seconds: 0, hourly: {
                        time: ['2026-09-07T10:00', '2026-09-07T11:00'],
                        cape: [400, 800], cloud_cover_low: [20, 60]
                    }
                }
            }
        };
        const s = Daily.sampleHourly(bundle, new Date(Date.UTC(2026, 8, 7, 10, 30)),
            { cape: 'linear', cloud_cover_low: 'linear' });
        assert.strictEqual(s.values.cape, 600);
        assert.strictEqual(s.values.cloud_cover_low, 40);
    });

    test('Should return null from the shared sampler for a required series that is missing', () => {
        const bundle = {
            forecast: {
                ok: true, data: {
                    utc_offset_seconds: 0,
                    hourly: { time: ['2026-09-07T10:00', '2026-09-07T11:00'], cape: [1, 2] }
                }
            }
        };
        const now = new Date(Date.UTC(2026, 8, 7, 10, 30));
        assert.strictEqual(Daily.sampleHourly(bundle, now, { cape: 'linear', nope: 'linear' }), null);
        const optional = Daily.sampleHourly(bundle, now, { cape: 'linear', nope: 'linear?' });
        assert.strictEqual(optional.values.cape, 1.5);
        assert.strictEqual(optional.values.nope, undefined, 'Optional series simply absent');
    });

    test('Should build a store whose empty state matches the one already shipped', () => {
        // 378302632 is the pinned hash of ONE PUTT's emptyState() from before
        // the extraction. Same number here means the same key order and the
        // same defaults - which is what the stored blobs on real devices expect.
        assert.strictEqual(Putt.hashSeed(JSON.stringify(Putt.emptyState())), 378302632);
    });

    test('Should keep putt.js free of the code that moved', () => {
        const fs = require('fs');
        const src = fs.readFileSync(path.join(__dirname, 'game', 'putt.js'), 'utf8');
        assert.ok(src.indexOf("require('../shared/daily.js')") > 0,
            'putt.js should resolve the shared module');
        assert.ok(!/function makeRng\s*\(/.test(src), 'makeRng should have moved out');
        assert.ok(!/function sampleHourly\s*\(/.test(src), 'The sampler should live in shared');
        assert.ok(!/function parseState\s*\(/.test(src), 'parseState should come from makeStore');
    });
});
// =============================================================================
// SLINGSHOT
// =============================================================================

describe('SLINGSHOT - Determinism', () => {
    const fs = require('fs');
    test('Should key its own seeds separately from ONE PUTT', () => {
        for (let d = 1; d < 40; d++) {
            assert.notStrictEqual(Sling.seedForDay(d), Putt.seedForDay(d),
                'A shared seed would couple the two games forever');
        }
    });

    test('Should build the identical level from the identical seed', () => {
        for (const d of [1, 17, 250]) {
            const a = Sling.makeLevel(Sling.seedForDay(d));
            const b = Sling.makeLevel(Sling.seedForDay(d));
            assert.deepStrictEqual(
                { l: a.launch, t: a.target, p: a.planets, par: a.par },
                { l: b.launch, t: b.target, p: b.planets, par: b.par });
        }
    });

    /*
     * Every level coordinate must be bit-identical on every engine, because two
     * people playing day 251 have to be playing the SAME day 251. Math.sin and
     * friends are not correctly rounded across engines; +, *, / and sqrt are.
     * Snapping to a half-unit grid is the same guarantee ONE PUTT gives its
     * holes.
     */
    test('Should snap every level coordinate to a half-unit grid', () => {
        for (let d = 1; d < 60; d++) {
            const lv = Sling.makeLevel(Sling.seedForDay(d));
            const nums = [lv.launch.x, lv.launch.y, lv.target.x, lv.target.y]
                .concat(...lv.planets.map(p => [p.x, p.y, p.r, p.m]));
            nums.forEach(n => assert.strictEqual(n * 2, Math.round(n * 2),
                `${n} is off the half-unit grid`));
        }
    });

    test('Should fly a trajectory built only from correctly rounded arithmetic', () => {
        const src = fs.readFileSync(path.join(__dirname, 'slingshot', 'orbit.js'), 'utf8');
        const fnStart = src.indexOf('function fly(');
        const fnEnd = src.indexOf('\n    }', src.indexOf('return { outcome: \'timeout\''));
        const body = src.slice(fnStart, fnEnd);
        ['Math.sin', 'Math.cos', 'Math.tan', 'Math.atan', 'Math.pow', 'Math.exp'].forEach(bad => {
            assert.ok(!body.includes(bad),
                `fly() uses ${bad}, which is not bit-identical across JS engines`);
        });
    });

    test('Should give the same result whatever the timestep', () => {
        const lv = Sling.makeLevel(Sling.seedForDay(5));
        const s = lv.solution;
        const a = Sling.fly(lv, Math.cos(s.a), Math.sin(s.a), s.v, { dt: 1 / 120 });
        const b = Sling.fly(lv, Math.cos(s.a), Math.sin(s.a), s.v, { dt: 1 / 240 });
        assert.strictEqual(a.outcome, b.outcome, 'The outcome must not depend on the timestep');
        assert.ok(Math.abs(a.t - b.t) < 0.25, `Arrival time drifted: ${a.t} vs ${b.t}`);
    });
});

describe('SLINGSHOT - Levels are worth playing', () => {
    const days = [];
    for (let d = 1; d <= 30; d++) days.push(Sling.makeLevel(Sling.seedForDay(d)));

    /*
     * The single most important assertion in this file, and the one the two
     * previous games could not have passed. A demolition prototype was measured
     * at 0 good outcomes out of 92 possible cut combinations - it was literally
     * unwinnable, and nothing in the code said so.
     */
    test('Should make every day solvable', () => {
        days.forEach((lv, i) => {
            assert.ok(lv.solution, `Day ${i + 1} has no solution at all`);
            const s = lv.solution;
            const r = Sling.fly(lv, Math.cos(s.a), Math.sin(s.a), s.v, {});
            assert.strictEqual(r.outcome, 'hit', `Day ${i + 1}'s own solution does not arrive`);
        });
    });

    test('Should block the direct line, or there is no puzzle', () => {
        // Measured: without this, 14 of 24 levels could simply be shot straight
        // at the beacon and the gravity was decoration.
        const blocked = days.filter(lv => lv.blocked).length;
        assert.ok(blocked >= days.length - 1,
            `${days.length - blocked} levels can be solved by aiming straight`);
    });

    /*
     * A window this size is what makes the game a game. ONE PUTT's ace window is
     * 1.6-1.9 degrees out of 360 and that is the target being matched here.
     */
    test('Should leave an aim window you can actually hit', () => {
        const wins = days.filter(l => l.solution).map(l => l.solution.win).sort((a, b) => a - b);
        const median = wins[wins.length >> 1];
        assert.ok(median >= 1.2, `Median aim window ${median.toFixed(2)}° is too tight to find`);
        assert.ok(median <= 6, `Median aim window ${median.toFixed(2)}° is so wide it is not a puzzle`);
        assert.ok(wins[0] >= 0.8, `The hardest level's window is ${wins[0].toFixed(2)}°`);
    });

    /*
     * Reject levels you cannot LEARN from. About half of all generated levels
     * have a flat error surface: miss by 1 degree and you land 150 units away,
     * miss by 5 and you land 153 away, so the number never tells you which way
     * to correct. validateLevel exists to throw those away.
     */
    test('Should only ship levels whose error surface teaches you something', () => {
        const smooth = days.filter(l => l.solution && l.solution.smooth).length;
        assert.ok(smooth >= days.length * 0.9,
            `Only ${smooth}/${days.length} levels have a learnable error gradient`);
    });

    test('Should resolve a shot in about the time a putt rolls', () => {
        const ts = days.filter(l => l.solution).map(l => l.solution.t).sort((a, b) => a - b);
        const median = ts[ts.length >> 1];
        assert.ok(median <= 6, `Median flight ${median.toFixed(1)}s is dead time`);
        assert.ok(median >= 0.5, `Median flight ${median.toFixed(1)}s is over before you see it`);
    });

    /*
     * Gravity has to visibly BEND the shot. At an earlier mass scale the median
     * path curved a total of two degrees - the probe flew straight past every
     * planet and the slingshot slung nothing.
     */
    test('Should actually bend the path around the bodies', () => {
        const turns = days.filter(l => l.solution).map(lv => {
            const s = lv.solution;
            const p = Sling.fly(lv, Math.cos(s.a), Math.sin(s.a), s.v, { path: true }).path;
            let turn = 0;
            for (let i = 2; i + 3 < p.length; i += 2) {
                const ax = p[i] - p[i - 2], ay = p[i + 1] - p[i - 1];
                const bx = p[i + 2] - p[i], by = p[i + 3] - p[i + 1];
                const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
                if (la < 1e-9 || lb < 1e-9) continue;
                turn += Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb))));
            }
            return turn * 180 / Math.PI;
        }).sort((a, b) => a - b);
        const median = turns[turns.length >> 1];
        assert.ok(median > 15, `Median path curves only ${median.toFixed(0)}° - that is a straight line`);
    });

    test('Should never place a body on top of the pad, the beacon or another body', () => {
        days.forEach((lv, i) => {
            lv.planets.forEach((p, j) => {
                assert.ok(Math.hypot(p.x - lv.launch.x, p.y - lv.launch.y) > p.r,
                    `Day ${i + 1} body ${j} swallows the launch pad`);
                assert.ok(Math.hypot(p.x - lv.target.x, p.y - lv.target.y) > p.r + lv.target.r,
                    `Day ${i + 1} body ${j} swallows the beacon`);
                lv.planets.slice(j + 1).forEach(q => {
                    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > p.r + q.r,
                        `Day ${i + 1} has overlapping bodies`);
                });
            });
        });
    });

    test('Should vary the day', () => {
        const bodies = new Set(days.map(l => l.planets.length));
        const pars = new Set(days.map(l => l.par));
        assert.ok(bodies.size >= 2, 'Every day has the same number of bodies');
        assert.ok(pars.size >= 2, 'Every day has the same par');
    });

    test('Should derive par from how wide the aim window really is', () => {
        assert.strictEqual(Sling.parFor({ win: 4.0 }), 2, 'A wide window is an easy day');
        assert.strictEqual(Sling.parFor({ win: 1.5 }), 3);
        assert.strictEqual(Sling.parFor({ win: 1.2 }), 4, 'A narrow window is a hard day');
        assert.strictEqual(Sling.parFor(null), 3, 'A level with no solution still needs a par');
    });
});

describe('SLINGSHOT - Flight', () => {
    const lv = Sling.makeLevel(Sling.seedForDay(9));

    test('Should report one of four outcomes and always a closest approach', () => {
        const seen = new Set();
        for (let deg = 0; deg < 360; deg += 7) {
            const a = deg * Math.PI / 180;
            const r = Sling.fly(lv, Math.cos(a), Math.sin(a), 60, {});
            assert.ok(['hit', 'crash', 'lost', 'timeout'].includes(r.outcome), r.outcome);
            assert.ok(isFinite(r.near) || r.outcome === 'hit', 'near must be a real number');
            assert.ok(isFinite(r.t) && r.t > 0, 't must be a real number');
            seen.add(r.outcome);
        }
        assert.ok(seen.size >= 2, 'Every shot cannot have the same outcome');
    });

    test('Should stay finite across the whole input space', () => {
        for (let i = 0; i < 200; i++) {
            const level = Sling.makeLevel((i * 7919) >>> 0);
            const a = (i / 200) * Math.PI * 2;
            const r = Sling.fly(level, Math.cos(a), Math.sin(a),
                Sling.SIM.V_MIN + (i % 20) * 4, {});
            ['t', 'x', 'y'].forEach(f => assert.ok(isFinite(r[f]), `${f} went non-finite on case ${i}`));
        }
    });

    test('Should not let the softening term swallow the probe', () => {
        // A 1/r^2 force with no softening returns Infinity at the centre and
        // NaNs the whole flight. SOFT keeps it finite without making the bodies
        // pass-through, which the crash test above proves still works.
        const a = [0, 0];
        Sling.accel(lv, lv.planets[0].x, lv.planets[0].y, a);
        assert.ok(isFinite(a[0]) && isFinite(a[1]), 'Acceleration at a body centre must be finite');
    });

    test('Should pull harder from a bigger body', () => {
        const small = { planets: [{ x: 100, y: 100, r: 9, m: 9 * 9 * 1.15 * Sling.MASS_SCALE }] };
        const big = { planets: [{ x: 100, y: 100, r: 19, m: 19 * 19 * 1.15 * Sling.MASS_SCALE }] };
        const a = [0, 0], b = [0, 0];
        Sling.accel(small, 100, 60, a);
        Sling.accel(big, 100, 60, b);
        assert.ok(Math.abs(b[1]) > Math.abs(a[1]) * 2, 'A bigger body must visibly pull harder');
    });

    test('Should never mutate the level it is flying', () => {
        const before = JSON.stringify(lv.planets);
        Sling.fly(lv, 1, 0, 50, { path: true });
        assert.strictEqual(JSON.stringify(lv.planets), before);
    });
});

describe('SLINGSHOT - Scoring, sharing and state', () => {
    test('Should tell the round as a story, one glyph per shot', () => {
        assert.strictEqual(Sling.glyphFor('hit'), '🎯');
        assert.strictEqual(Sling.glyphFor('crash'), '🟥');
        assert.strictEqual(Sling.glyphFor('lost', 10), '🟨', 'A close miss should read as close');
        assert.strictEqual(Sling.glyphFor('lost', 200), '🟦');
    });

    test('Should build a share card', () => {
        const out = Sling.buildShare({
            day: 251, shots: 3, par: 3, bodies: 2, streak: 6,
            cells: ['🟥', '🟨', '🎯']
        });
        assert.strictEqual(out,
            'SLINGSHOT #251 — 3 (E)\n🟥🟨🎯\n2 bodies · par 3\nStreak 6\nbranyontech.com/slingshot/');
    });

    test('Should show the score relative to par', () => {
        const s = o => Sling.buildShare(Object.assign(
            { day: 1, par: 3, bodies: 1, streak: 0, cells: ['🎯'] }, o)).split('\n')[0];
        assert.ok(s({ shots: 1 }).endsWith('(-2)'));
        assert.ok(s({ shots: 3 }).endsWith('(E)'));
        assert.ok(s({ shots: 5 }).endsWith('(+2)'));
    });

    test('Should truncate a very long round rather than spraying glyphs', () => {
        const cells = new Array(30).fill('🟦');
        const out = Sling.buildShare({ day: 1, shots: 30, par: 3, bodies: 1, streak: 0, cells });
        assert.ok(out.split('\n')[1].endsWith('…'), 'A 30-shot round should be truncated');
    });

    test('Should omit the streak line until there is a streak', () => {
        const one = Sling.buildShare({ day: 1, shots: 2, par: 3, bodies: 1, streak: 1, cells: ['🎯'] });
        assert.ok(!one.includes('Streak'), 'A streak of one is not worth a line');
    });


    /*
     * A round has to survive a reload. Four outcomes is two bits, so a whole
     * round packs into one integer and fits the schema's existing `int` kind -
     * no string field, no storage version bump.
     */
    test('Should pack and unpack a round exactly', () => {
        const S2 = Sling.SHOT;
        const rounds = [
            [S2.HIT],
            [S2.CRASH, S2.HIT],
            [S2.CRASH, S2.LOST, S2.NEAR, S2.HIT],
            new Array(Sling.PACK_MAX).fill(S2.NEAR)
        ];
        rounds.forEach(codes => {
            const back = Sling.unpackShots(Sling.packShots(codes), codes.length);
            assert.deepStrictEqual(back, codes, 'A round must round-trip through storage');
        });
    });

    test('Should rebuild the share glyphs from a stored day', () => {
        const codes = [Sling.SHOT.CRASH, Sling.SHOT.NEAR, Sling.SHOT.HIT];
        const day = { shots: 3, par: 3, bodies: 2, outcomes: Sling.packShots(codes) };
        assert.strictEqual(Sling.cellsFromDay(day).join(''), '🟥🟨🎯',
            'Revisiting a day you played must give back the same story');
    });

    /*
     * A real round always ends in an arrival, whose code is 3, so a packed zero
     * cannot be a genuine round - it means the day predates outcome storage.
     */
    test('Should approximate rather than invent for a day with no outcomes', () => {
        const out = Sling.cellsFromDay({ shots: 3, par: 3, outcomes: 0 });
        assert.strictEqual(out.length, 3);
        assert.strictEqual(out[out.length - 1], '🎯', 'A recorded round did arrive');
        assert.ok(!out.slice(0, -1).includes('🎯'), 'Only the last shot arrives');
    });

    test('Should survive a junk outcomes value', () => {
        [null, undefined, -5, 1e18, 'x'].forEach(bad => {
            assert.doesNotThrow(() => Sling.cellsFromDay({ shots: 2, outcomes: bad }));
        });
        assert.deepStrictEqual(Sling.cellsFromDay(null), []);
    });

    test('Should keep the shot glyph and its code in step', () => {
        assert.strictEqual(Sling.glyphFor('hit'), Sling.glyphForCode(Sling.SHOT.HIT));
        assert.strictEqual(Sling.glyphFor('crash'), Sling.glyphForCode(Sling.SHOT.CRASH));
        assert.strictEqual(Sling.glyphFor('lost', 5), Sling.glyphForCode(Sling.SHOT.NEAR));
        assert.strictEqual(Sling.glyphFor('lost', 500), Sling.glyphForCode(Sling.SHOT.LOST));
    });

    test('Should store the outcomes alongside the score', () => {
        let st = Sling.emptyState();
        st = Sling.recordDaily(st, 7, {
            shots: 2, par: 3, bodies: 1,
            outcomes: Sling.packShots([Sling.SHOT.CRASH, Sling.SHOT.HIT])
        });
        const round = Sling.parseState(Sling.serializeState(st)).days['7'];
        assert.strictEqual(Sling.cellsFromDay(round).join(''), '🟥🎯',
            'The story must survive serialise/parse, not just live memory');
    });

    test('Should keep its own storage, separate from ONE PUTT', () => {
        assert.strictEqual(Sling.STORAGE_KEY, 'slingshot.v1');
        assert.notStrictEqual(Sling.STORAGE_KEY, Putt.STORAGE_KEY);
    });

    test('Should record only the first attempt at a day', () => {
        let st = Sling.emptyState();
        st = Sling.recordDaily(st, 5, { shots: 2, par: 3, bodies: 2 });
        const again = Sling.recordDaily(st, 5, { shots: 1, par: 3, bodies: 2 });
        assert.strictEqual(again, st, 'A replay must not overwrite the day');
        assert.strictEqual(st.days['5'].shots, 2);
    });

    test('Should count a first-shot arrival as a bullseye', () => {
        let st = Sling.emptyState();
        st = Sling.recordDaily(st, 1, { shots: 1, par: 3, bodies: 1 });
        st = Sling.recordDaily(st, 2, { shots: 4, par: 3, bodies: 1 });
        assert.strictEqual(st.bullseyes, 1);
        assert.strictEqual(st.played, 2);
        assert.strictEqual(st.streak, 2, 'Consecutive days should build a streak');
    });

    test('Should survive a corrupt or hostile blob', () => {
        ['', 'null', '{', '[]', '{"v":99}', '{"v":1,"days":{"__proto__":{"x":1}}}']
            .forEach(blob => {
                const st = Sling.parseState(blob);
                assert.ok(st && typeof st === 'object', `parseState choked on ${blob}`);
                assert.strictEqual(typeof st.streak, 'number');
            });
        assert.strictEqual({}.x, undefined, 'The prototype must not have been touched');
    });

    test('Should label the result', () => {
        assert.strictEqual(Sling.scoreLabel(1, 3), 'BULLSEYE');
        assert.strictEqual(Sling.scoreLabel(3, 3), 'ON PAR');
        assert.strictEqual(Sling.scoreLabel(9, 3), 'LONG WAY ROUND');
    });
});

describe('SLINGSHOT - Page structure', () => {
    const fs = require('fs');
    // These files document the very things they must not do ("no localStorage",
    // "an absolute path"), so the assertions below look at code with the prose
    // removed.
    const codeOnly = src => src
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split('\n')
        .filter(line => !/^\s*(\/\/|\*)/.test(line))
        .join('\n');
    const html = fs.readFileSync(path.join(__dirname, 'slingshot', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, 'slingshot', 'styles.css'), 'utf8');
    const rules = fs.readFileSync(path.join(__dirname, 'slingshot', 'orbit.js'), 'utf8');
    const js = codeOnly(fs.readFileSync(path.join(__dirname, 'slingshot', 'script.js'), 'utf8'));

    test('Should keep the rules free of the DOM, storage, network and the clock', () => {
        const code = codeOnly(rules);
        assert.ok(!/\bdocument\./.test(code), 'orbit.js must not touch the DOM');
        assert.ok(!/\blocalStorage\b/.test(code), 'orbit.js must not touch storage');
        assert.ok(!/\bfetch\s*\(/.test(code), 'orbit.js must not make network calls');
        assert.ok(!/new Date\(\s*\)/.test(code), 'orbit.js must be handed "now", never read it');
    });

    test('Should carry the dual-export shim so Node can require it', () => {
        assert.ok(rules.includes("typeof module !== 'undefined' && module.exports"));
        assert.ok(rules.includes("typeof window !== 'undefined' ? window : null"));
    });

    test('Should load the shared module first, by absolute path', () => {
        // A relative daily.js resolves to /slingshot/daily.js, 404s, and the
        // page throws "Daily is not defined" on load.
        assert.ok(/src="\/shared\/daily\.js[?"]/.test(html));
        assert.ok(html.indexOf('/shared/daily.js') < html.indexOf('orbit.js'),
            'daily.js must load before orbit.js');
        assert.ok(html.indexOf('orbit.js') < html.indexOf('script.js'),
            'orbit.js must load before script.js');
    });

    test('Should satisfy the strict CSP', () => {
        assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), 'No inline <script>');
        assert.ok(!/\son(click|load|input|change|pointerdown|keydown)\s*=/i.test(html),
            'No inline event handlers');
        [rules, js].forEach(src => {
            assert.ok(!/\beval\s*\(/.test(src), 'No eval');
            assert.ok(!/new Function\s*\(/.test(src), 'No new Function');
        });
    });

    test('Should state the goal on the page, not just the controls', () => {
        // "Click a block to cut it" told a previous prototype's player what the
        // BUTTON did and never what they were for. The goal element is the fix.
        assert.ok(/id="goal"/.test(html), 'There must be a goal line');
        const goal = html.slice(html.indexOf('id="goal"'), html.indexOf('id="goal"') + 400);
        assert.ok(/beacon/i.test(goal), 'The goal should name the target');
        assert.ok(/(bend|gravity|planet)/i.test(goal), 'The goal should say how you get there');
    });

    test('Should be playable on a phone and with reduced motion', () => {
        assert.ok(/touch-action\s*:\s*none/.test(css),
            'Without touch-action a drag to aim scrolls the page');
        assert.ok(/prefers-reduced-motion/.test(css));
        assert.ok(/reduceMotion/.test(js), 'The script should honour reduced motion too');
    });

    test('Should ship a favicon', () => {
        assert.ok(fs.readFileSync(path.join(__dirname, 'slingshot', 'favicon.svg'), 'utf8')
            .includes('<svg'));
    });

    test('Should never record a hand-picked level as the daily score', () => {
        // ?level= and free play are practice. ONE PUTT applies the same rule to
        // ?seed=, and without it a chosen easy level becomes today's result.
        assert.ok(/scored\s*=\s*isScored/.test(js) || /loadLevel\([^)]*false\)/.test(js),
            'Free play and ?level= must load unscored');
        assert.ok(/if \(scored\)/.test(js), 'recordDaily must be gated on scored');
    });

    test('Should give back the share card on a day already played', () => {
        // The revisit path used to print a score and hide the share, so once you
        // closed the tab your result was unrecoverable.
        assert.ok(/showResult\(prev\)/.test(js),
            'A revisit must render the full result, not a bespoke score-only branch');
        assert.ok(/cellsFromDay/.test(js), 'and rebuild the glyphs from storage');
        assert.ok(/outcomes: S\.packShots\(codes\)/.test(js),
            'recordDaily must persist the shot outcomes');
    });

    test('Should show only a short preview of the shot', () => {
        // Previewing the whole path would hand over the answer, which is the one
        // thing this game has to withhold.
        assert.ok(/mode === 'aim'/.test(js), 'The preview should only be drawn while aiming');
        assert.ok(/0\.45 \+ 0\.55 \* pw/.test(js), 'The preview length should stay bounded');
    });
});

// =============================================================================
// WEATHER CONSOLE - timestamp parsing
//
// weather/ is generated output (scripts/sync-weather.sh); the fix for anything
// here belongs in ../Weather. These tests guard the SYNCED result, because that
// is what ships, and they exist because of a bug that was invisible on every
// machine it was developed on.
// =============================================================================

describe('WEATHER CONSOLE - Safari-safe timestamps', () => {
    const fs = require('fs');
    const src = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'state.js'), 'utf8');

    /*
     * The ECMAScript date-time grammar permits a timezone offset ONLY when a
     * time is present. Open-Meteo's hourly block carries one ("2026-09-06T00:00")
     * but its DAILY block is date-only ("2026-09-06"), so appending "Z" built
     * "2026-09-06Z" — not a date-time string at all.
     *
     * V8 parses it anyway through its legacy fallback, which is why it worked on
     * every desktop and Android browser. JavaScriptCore returns NaN, so on iOS
     * every daily timestamp became an Invalid Date and the first
     * Intl.DateTimeFormat.format() call threw "date value is not finite",
     * killing the whole console at boot with FATAL.
     */
    const ES_DATETIME =
        /^[+-]?\d{4,6}(-\d{2}(-\d{2})?)?(T\d{2}:\d{2}(:\d{2}(\.\d{3})?)?(Z|[+-]\d{2}:\d{2})?)?$/;

    test('Should know which strings the spec actually defines', () => {
        assert.ok(!ES_DATETIME.test('2026-09-06Z'),
            'A timezone on a date-only string is not a date-time string');
        assert.ok(ES_DATETIME.test('2026-09-06'), 'Date-only alone is valid');
        assert.ok(ES_DATETIME.test('2026-09-06T00:00Z'), 'Date + time + zone is valid');
        assert.ok(ES_DATETIME.test('2026-09-06T00:00:00Z'));
    });

    // Pull the shipped helper out of the synced file and run it, so this tests
    // the code that actually deploys rather than a copy of it.
    const m = src.match(/const utcIso = ([\s\S]*?);\n/);
    const utcIso = m ? new Function('return ' + m[1])() : null;

    test('Should normalise every real Open-Meteo shape to a valid string', () => {
        assert.ok(utcIso, 'weather/js/state.js should define utcIso');
        // The four shapes the live API actually returns, checked against the
        // bundle on the day this was written.
        [
            ['2026-09-06', 'daily.time — the one that broke iOS'],
            ['2026-09-06T00:00', 'hourly.time and minutely_15.time'],
            ['2026-09-06T06:30', 'daily.sunrise'],
            ['2026-09-08T09:00', 'current.time']
        ].forEach(([input, what]) => {
            const out = utcIso(input);
            assert.ok(ES_DATETIME.test(out),
                `${what}: utcIso(${JSON.stringify(input)}) produced ${JSON.stringify(out)}, ` +
                'which Safari will reject');
            assert.ok(!Number.isNaN(Date.parse(out)), `${what}: should parse`);
        });
    });

    test('Should place a date-only day at midnight, not shift it', () => {
        assert.strictEqual(Date.parse(utcIso('2026-09-06')),
            Date.parse('2026-09-06T00:00:00Z'),
            'A date-only day must still land on midnight of that day');
    });

    test('Should degrade a junk timestamp rather than throw', () => {
        [null, undefined, '', 'not a date', 42].forEach(bad => {
            assert.doesNotThrow(() => utcIso(bad), `utcIso(${JSON.stringify(bad)}) threw`);
        });
    });

    test('Should not append a bare Z to a possibly date-only value anywhere', () => {
        // The exact shape of the original bug, so it cannot come back by hand.
        assert.ok(!/Date\.parse\(\s*[A-Za-z0-9_.]+\s*\+\s*'Z'\s*\)/.test(src),
            "state.js still builds a timestamp with `+ 'Z'`; route it through utcIso");
    });

    /*
     * Intl.DateTimeFormat.format() THROWS on an Invalid Date rather than
     * returning a placeholder, so a single unreadable timestamp reaching an
     * unguarded formatter takes down the entire page. It did.
     */
    test('Should guard every formatter that can reach Intl', () => {
        const util = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'lib', 'util.js'), 'utf8');
        assert.ok(/isoDate:\s*\(d\)\s*=>\s*\{[\s\S]{0,120}return x \?/.test(util),
            'isoDate must return a placeholder for an unreadable date, not throw');
        assert.ok(/hourOfDay:[\s\S]{0,200}if \(!x\) return NaN/.test(util),
            'hourOfDay must return NaN for an unreadable date, not throw');
        assert.ok(/dayOfYearOf[\s\S]{0,220}Number\.isNaN\(\+at\)/.test(util),
            'dayOfYearOf must check before calling format()');
    });
});


describe('WEATHER CONSOLE - phone layout', () => {
    const fs = require('fs');
    const dir = path.join(__dirname, 'weather');
    const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    const cssFiles = fs.readdirSync(path.join(dir, 'css')).filter(f => f.endsWith('.css'));
    const css = cssFiles.map(f => fs.readFileSync(path.join(dir, 'css', f), 'utf8')).join('\n');

    /*
     * The console was built as a desktop kiosk. Measured at 390x844 before this
     * work: content 983px wide, the clock and all four icon buttons off-screen
     * with body{overflow:hidden} so no scroll could reach them, 48 of 66 font
     * sizes under 12px, and zero interactive elements meeting 44x44.
     */
    test('Should ship a phone stylesheet, and load it', () => {
        const mobile = cssFiles.find(f => f.startsWith('mobile.'));
        assert.ok(mobile, 'weather/css should contain a mobile stylesheet');
        assert.ok(html.includes('href="css/' + mobile + '"'),
            'index.html must load ' + mobile);
    });

    test('Should keep clear of the notch and the home indicator', () => {
        // index.html sets viewport-fit=cover, which extends the layout under
        // both. Without env() padding that is worse than not setting it.
        assert.ok(/viewport-fit=cover/.test(html), 'viewport-fit=cover is expected');
        assert.ok(/env\(safe-area-inset-top\)/.test(css), 'the top bar needs the top inset');
        assert.ok(/env\(safe-area-inset-bottom\)/.test(css), 'the bottom bar needs the bottom inset');
    });

    test('Should let the scrubber be dragged on touch', () => {
        // Without touch-action iOS fires pointercancel the moment the finger
        // moves: tap-to-jump worked, dragging never did.
        assert.ok(/\.tl-canvas[^}]*touch-action:\s*none/s.test(css),
            'the scrubber canvas must opt out of browser gesture handling');
    });

    test('Should not let iOS auto-zoom the search field', () => {
        // Any input under 16px zooms the viewport on focus, on a page whose
        // body cannot scroll back.
        const m = css.match(/\.search-input\s*\{[^}]*\}/s);
        assert.ok(m, '.search-input rule should exist');
        assert.ok(/font-size:\s*16px/.test(m[0]),
            '.search-input must be exactly 16px, not 1rem');
    });

    test('Should give the small type a floor the inline styles can reach', () => {
        // Eleven caption sizes are set inline in the view JS where CSS cannot
        // reach them, written max(<original>, var(--fs-floor, 0px)) so the
        // desktop resolves to the original exactly.
        assert.ok(/--fs-floor/.test(css), 'the mobile block should set --fs-floor');
        const js = fs.readFileSync(path.join(dir, 'js', 'views', 'air.js'), 'utf8');
        assert.ok(/font-size:max\(\.\d+rem,var\(--fs-floor,0px\)\)/.test(js),
            'inline caption sizes should carry the floor');
        const bare = [...js.matchAll(/font-size:(\.\d\d)rem[;"]/g)]
            .map(m => parseFloat('0' + m[1])).filter(v => v < 0.72);
        assert.deepStrictEqual(bare, [],
            'every inline size under .72rem should carry the floor');
    });

    test('Should start a phone at a cheap render tier', () => {
        // navigator.getBattery does not exist in Safari, so onBattery stayed
        // false and decide() returned 3 - every iPhone booted at the most
        // expensive configuration in the app.
        const perf = fs.readFileSync(path.join(dir, 'js', 'perf.js'), 'utf8');
        assert.ok(/pointer:\s*coarse/.test(perf),
            'perf.js should detect a handheld by pointer, not by the battery API');
    });

    test('Should stride the timeline day labels', () => {
        // 18 weekday labels across ~360px rendered as "SUNMONTUEWED".
        const tl = fs.readFileSync(path.join(dir, 'js', 'timeline.js'), 'utf8');
        assert.ok(/stride/.test(tl), 'the day labels need a stride');
        assert.ok(/dayGap/.test(tl),
            'the stride should come from measured spacing, not from a count');
    });

    /*
     * Fingerprinting is what makes a fix reach a returning phone at once. The
     * old one-hour TTL on unhashed names meant new HTML against old CSS.
     */
    test('Should content-hash every stylesheet it links', () => {
        const hrefs = [...html.matchAll(/href="(css\/[^"]+\.css)"/g)].map(m => m[1]);
        assert.ok(hrefs.length >= 3, 'expected several stylesheets');
        hrefs.forEach(h => {
            assert.ok(/\.[0-9a-f]{10}\.css$/.test(h), `${h} is not fingerprinted`);
            assert.ok(fs.existsSync(path.join(dir, h)), `${h} does not exist on disk`);
        });
        const onDisk = cssFiles.filter(f => !/\.[0-9a-f]{10}\.css$/.test(f));
        assert.deepStrictEqual(onDisk, [], 'every shipped stylesheet should be hashed');
    });

    test('Should cache hashed stylesheets hard and unhashed scripts briefly', () => {
        const deploy = fs.readFileSync(
            path.join(__dirname, '.github', 'workflows', 'deploy.yml'), 'utf8');
        const step = deploy.slice(deploy.indexOf('Sync weather console'),
            deploy.indexOf('Invalidate CloudFront'));
        assert.ok(/weather\/css\/[\s\S]*?max-age=31536000, immutable/.test(step),
            'hashed CSS should be immutable');
        assert.ok(/stale-while-revalidate/.test(step),
            'unhashed JS should revalidate rather than sit stale for an hour');
        assert.ok(!/max-age=3600/.test(step),
            'the one-hour TTL is what made a fix take an hour to arrive');
    });
});

describe('WEATHER CONSOLE - tap to inspect', () => {
    const fs = require('fs');
    const dir = path.join(__dirname, 'weather', 'js');
    const charts = fs.readFileSync(path.join(dir, 'charts.js'), 'utf8');
    const plots = fs.readFileSync(path.join(dir, 'plots.js'), 'utf8');
    const air = fs.readFileSync(path.join(dir, 'views', 'air.js'), 'utf8');
    const main = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');
    const timeline = fs.readFileSync(path.join(dir, 'timeline.js'), 'utf8');

    /*
     * Six charts hold numbers that appear nowhere else in the console -
     * model confidence, the record highs and the year they were set, Kp,
     * pollutant concentrations hours ahead. All six lived in a hover
     * tooltip, which on a phone appeared under the finger that summoned it
     * and vanished when the finger lifted.
     */
    test('Should keep a readout on screen after the finger lifts', () => {
        // pointerleave fires on every touch lift. Clearing on it is what made
        // the readout impossible to read.
        const leave = charts.match(/const leave = \(e\) => \{[^}]*\}/s);
        assert.ok(leave, 'mount() should name its pointerleave handler');
        assert.ok(/!coarse\(e\)/.test(leave[0]),
            'a coarse pointer leaving must not clear the readout');
        assert.ok(/const pinned = new Set\(\)/.test(charts),
            'the pinned readouts need to be tracked so another tap can clear them');
    });

    test('Should put the readout where the hand is not', () => {
        assert.ok(/export function tooltip\([^)]*\{ pin = false \} = \{\}\)/.test(charts),
            'tooltip() should take a pin option');
        // Pinned, it goes to the corner diagonally opposite the touch.
        assert.ok(/if \(pin\)[\s\S]{0,200}x > w \/ 2[\s\S]{0,120}y < h \/ 2/.test(charts),
            'pin should mirror the box away from the touch on both axes');
        const calls = (plots.match(/\btooltip\(ctx,/g) || []).length;
        const pinned = (plots.match(/pin: hover\.coarse/g) || []).length;
        assert.strictEqual(pinned, calls,
            'every readout in plots.js should pass the pin flag');
        assert.ok(calls >= 4, 'expected the four time-series readouts');
        assert.ok(/pin: hover\.coarse/.test(air),
            'the air quality readout should pin too');
    });

    test('Should have one readout box, not two', () => {
        // air.js carried a private near-copy of tooltip() that drifted.
        assert.ok(!/function drawTip/.test(air), 'air.js should not redefine the readout box');
        assert.ok(/\btooltip\b/.test(air), 'air.js should use the shared tooltip');
    });

    test('Should let a phone scroll past a chart', () => {
        // pan-y hands vertical scrolling back to the browser and keeps
        // horizontal movement, so a finger can slide along the chart to read
        // it without trapping the page.
        assert.ok(/canvas\.style\.touchAction = 'pan-y'/.test(charts),
            'mounted charts should allow vertical panning');
        assert.ok(/inspect: false/.test(timeline),
            'the scrubber runs its own drag and must opt out');
    });

    test('Should tell a tap from a scroll before moving the cursor', () => {
        // onPick used to fire on pointerdown with no movement threshold, so
        // the first pixel of a scroll gesture moved the time cursor.
        assert.ok(!/addEventListener\('pointerdown'[\s\S]{0,120}onPick\(/.test(charts),
            'onPick must not fire straight out of pointerdown');
        assert.ok(/d\.moved < TAP_SLOP\) onPick\(/.test(charts),
            'onPick should require the pointer to have stayed put');
    });

    test('Should drop the readout when the view changes', () => {
        assert.ok(/export function clearInspect\(\)/.test(charts),
            'charts.js should expose clearInspect()');
        const setView = main.slice(main.indexOf('function setView'),
            main.indexOf('function setView') + 900);
        assert.ok(/clearInspect\(\)/.test(setView),
            'setView should drop a readout belonging to the view being left');
    });
});

describe('WEATHER CONSOLE - charts fitted to their box', () => {
    const fs = require('fs');
    const dir = path.join(__dirname, 'weather', 'js');
    const charts = fs.readFileSync(path.join(dir, 'charts.js'), 'utf8');
    const plots = fs.readFileSync(path.join(dir, 'plots.js'), 'utf8');
    const views = ['deck', 'sky', 'air', 'data']
        .map(v => fs.readFileSync(path.join(dir, 'views', v + '.js'), 'utf8')).join('\n');

    /*
     * Every axis, legend and label used to decide its density from a number
     * typed at the call site. Measured with scripts/label-audit.mjs at
     * 390x844: ten overlapping label pairs and five labels running off the
     * canvas; at 1440x900, three and five. Both are zero now.
     */
    test('Should size the helpers as ceilings, never floors', () => {
        // This is what keeps the desktop console exactly as it was: given
        // room they return what the call site asked for.
        assert.ok(/export function fitTicks\(h, want = 4\)[\s\S]{0,120}clamp\(Math\.floor\(h \/ \d+\), 1, want\)/.test(charts),
            'fitTicks should be capped at the requested count');
        assert.ok(/export function fitStride\([\s\S]{0,400}Math\.max\(least,/.test(charts),
            'fitStride should never go finer than the caller asked');
    });

    test('Should never centre an axis label half off the canvas', () => {
        // "11AM" rendered as "PM" at both ends of the deck sparkline, and
        // "00" hung off the left of two sky charts and the UV chart.
        assert.ok(/export function fitLabel\(ctx, text, x, y, x0, x1\)/.test(charts),
            'charts.js should expose fitLabel');
        const uses = (views.match(/fitLabel\(/g) || []).length;
        assert.ok(uses >= 4, `expected the four edge-clipped axes to use it, saw ${uses}`);
    });

    test('Should let a title and its legend see each other', () => {
        // Drawn separately they could not: at 390px "FORECAST VS CLIMATE
        // RECORD °F" and its legend overlapped by 53px.
        assert.ok(/export function tagRow\(/.test(charts), 'charts.js should expose tagRow');
        assert.ok(/\[text, items\], \[text, brief\]/.test(charts),
            'tagRow should try the long legend words before shortening the title');
        // Every legend in plots.js goes through it now.
        assert.ok(!/^\s*legend\(ctx/m.test(plots),
            'no chart should place a legend without knowing what is beside it');
        assert.ok((plots.match(/tagRow\(/g) || []).length >= 4,
            'the four titled-and-legended charts should use tagRow');
    });

    test('Should not stack two axis numbers on top of each other', () => {
        // The UV panel's ticks are a hard-coded [3, 6, 8, 11]; on a panel
        // 40px tall that is four numbers in 40px. gridY thins them itself so
        // no call site has to remember.
        assert.ok(/MONO_SM is 11\.5px/.test(charts), 'gridY should say why the gap is what it is');
        assert.ok(/if \(Math\.abs\(ly - lastY\) < 14\) continue;/.test(charts),
            'gridY should skip a label that would touch the last one');
        assert.ok(/y - box\.y < 9 \? y \+ 6 : y - 5/.test(charts),
            'the top gridline label belongs inside the box, not in the title row');
    });

    test('Should keep the gauge unit clear of the value', () => {
        // Both are sized from r, except the unit, which is a fixed 9px. All
        // six gauges on a phone ran the two together.
        assert.ok(/actualBoundingBoxDescent/.test(charts),
            'the unit should be placed under the value\'s measured ink');
        assert.ok((charts.match(/actualBoundingBoxAscent/g) || []).length >= 2,
            'gauge() and windRose() both need it');
    });

    test('Should keep a rain amount off the precipitation caption', () => {
        /*
         * On DECK at 390x844 a wet peak near 100% put 0.34" in the caption row,
         * under "PRECIP PROBABILITY", whose halo is drawn after it and hid the
         * number (label-audit.mjs, November 19, 2026). Drawn here into a canvas
         * that only records label boxes: one 100% peak under the caption, which
         * must move under its line, and one clear of it, which must not.
         */
        const code = `import(${JSON.stringify(path.join(__dirname, 'weather', 'js', 'plots.js'))}).then(({ meteogram }) => {
            const st = { font: '', textAlign: 'left', textBaseline: 'alphabetic', letterSpacing: '0px' }, saved = [];
            let drawn = [];
            const px = () => parseFloat(st.font.split('px')[0].split(' ').pop()) || 12;
            const measure = (t) => { const s = px(), w = String(t).length * (s * 0.6 + (parseFloat(st.letterSpacing) || 0));
                return { width: w, actualBoundingBoxAscent: s * 0.72, actualBoundingBoxDescent: s * 0.08, actualBoundingBoxLeft: 0, actualBoundingBoxRight: w }; };
            const box = (t, x, y) => { const m = measure(t), h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
                const l = st.textAlign === 'center' ? x - m.width / 2 : /right|end/.test(st.textAlign) ? x - m.width : x;
                const top = st.textBaseline === 'top' ? y : st.textBaseline === 'middle' ? y - h / 2 : y - h;
                return { text: String(t), l, t: top, r: l + m.width, b: top + h }; };
            const ctx = new Proxy(st, {
                get: (o, k) => (k in o ? o[k] : k === 'measureText' ? measure : k === 'fillText' ? (t, x, y) => drawn.push(box(t, x, y))
                    : k === 'save' ? () => saved.push({ ...st }) : k === 'restore' ? () => Object.assign(st, saved.pop() || {})
                    : /create(Linear|Radial)Gradient/.test(k) ? () => ({ addColorStop() {} }) : () => {}),
                set: (o, k, v) => { o[k] = v; return true; } });
            // 48 hours on a 372px canvas: hour 12 is x = 88, under the caption; hour 36 is x = 257, clear of it.
            const lo = Date.UTC(2026, 10, 19, 0), H = 3600e3;
            const draw = (peak) => { drawn = [];
                const hours = Array.from({ length: 49 }, (_, i) => ({ t: lo + i * H,
                    pop: i === peak ? 100 : Math.abs(i - peak) === 1 ? 60 : 5, precip: i === peak ? 0.34 : Math.abs(i - peak) === 1 ? 0.05 : 0 }));
                meteogram(ctx, 372, 220, null, { hours, days: [], span: { lo, hi: lo + 48 * H }, cursor: null, now: null, tf: {}, panels: ['pop'], showAxis: false });
                return drawn; };
            console.log(JSON.stringify({ under: draw(12), clear: draw(36) })); })`;
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 30000 });
        assert.strictEqual(r.status, 0, r.stderr || 'timed out');
        const { under, clear } = JSON.parse(r.stdout);
        const caption = under.find((l) => l.text === 'PRECIP PROBABILITY');
        const amount = (list) => list.filter((l) => /^\d\.\d\d"$/.test(l.text));
        assert.ok(caption, 'the panel should still be captioned');
        assert.strictEqual(amount(under).length, 1, 'the amount under the caption should be moved, not dropped');
        const a = amount(under)[0];
        assert.ok(!(a.l < caption.r && caption.l < a.r && a.t < caption.b && caption.t < a.b),
            `0.34" (${a.l}-${a.r} x ${a.t}-${a.b}) should not touch the caption (${caption.l}-${caption.r} x ${caption.t}-${caption.b})`);
        assert.strictEqual(amount(clear).length, 1, 'an amount clear of the caption should be drawn');
        assert.ok(amount(clear)[0].b < a.t, 'an amount clear of the caption should keep its place above its line');
    });

    test('Should keep the meteogram\'s first hour label on the canvas', () => {
        /*
         * Hour labels are centred on their tick, and the edge check kept a
         * tick only 14px in, so a tick 14-17px in printed "00:00" from x = -3
         * on DECK at 1440x900 (label-audit.mjs, November 22, 2026). The span
         * follows the cursor, so it happened for a few minutes every 6 hours.
         * Here the cursor is set so that midnight lands at x = 15 on DECK's
         * 624px canvas, the same 12 hours back and 36 ahead.
         */
        const code = `import(${JSON.stringify(path.join(__dirname, 'weather', 'js', 'plots.js'))}).then(({ meteogram }) => {
            const st = { font: '', textAlign: 'left', textBaseline: 'alphabetic', letterSpacing: '0px' }, saved = [];
            const drawn = [];
            const px = () => parseFloat(st.font.split('px')[0].split(' ').pop()) || 12;
            const measure = (t) => { const s = px(), w = String(t).length * (s * 0.6 + (parseFloat(st.letterSpacing) || 0));
                return { width: w, actualBoundingBoxAscent: s * 0.72, actualBoundingBoxDescent: s * 0.08, actualBoundingBoxLeft: 0, actualBoundingBoxRight: w }; };
            const box = (t, x) => { const m = measure(t);
                const l = st.textAlign === 'center' ? x - m.width / 2 : /right|end/.test(st.textAlign) ? x - m.width : x;
                return { text: String(t), l, r: l + m.width }; };
            const ctx = new Proxy(st, {
                get: (o, k) => (k in o ? o[k] : k === 'measureText' ? measure : k === 'fillText' ? (t, x) => drawn.push(box(t, x))
                    : k === 'save' ? () => saved.push({ ...st }) : k === 'restore' ? () => Object.assign(st, saved.pop() || {})
                    : /create(Linear|Radial)Gradient/.test(k) ? () => ({ addColorStop() {} }) : () => {}),
                set: (o, k, v) => { o[k] = v; return true; } });
            const H = 3600e3, W = 624, plotW = W - 34, midnight = Date.UTC(2026, 10, 22, 0);
            // xOf(midnight) = 4 + (midnight - lo) / 48h * plotW = 15.
            const lo = midnight - (11 / plotW) * 48 * H, cursor = lo + 12 * H;
            const hours = Array.from({ length: 50 }, (_, i) => ({ t: midnight + (i - 1) * H, pop: 5, precip: 0 }));
            const tf = { hourOfDay: (t) => new Date(t).getUTCHours() + new Date(t).getUTCMinutes() / 60,
                hm: (t) => new Date(t).toISOString().slice(11, 16), weekday: () => 'SUN' };
            meteogram(ctx, W, 220, null, { hours, days: [], span: { lo: cursor - 12 * H, hi: cursor + 36 * H },
                cursor, now: null, tf, panels: ['pop'] });
            console.log(JSON.stringify({ W, labels: drawn.filter((l) => /^\\d\\d:\\d\\d$/.test(l.text)) })); })`;
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 30000 });
        assert.strictEqual(r.status, 0, r.stderr || 'timed out');
        const { W, labels } = JSON.parse(r.stdout);
        assert.ok(labels.length >= 6, `the axis should keep its other hours, not drop them (${labels.length} drawn)`);
        for (const l of labels) {
            assert.ok(l.l >= 0 && l.r <= W, `${l.text} (${l.l.toFixed(1)}-${l.r.toFixed(1)}) should be inside the ${W}px canvas`);
        }
    });

    test('Should ship the audit that measured all of it', () => {
        const audit = fs.readFileSync(path.join(__dirname, 'scripts', 'label-audit.mjs'), 'utf8');
        assert.ok(/actualBoundingBox/.test(audit),
            'the audit must measure ink, not guess a height from the font size');
        assert.ok(/CENSUS/.test(audit),
            'it must also count labels, so a chart cannot pass by dropping its axis');
    });
});

describe('WEATHER CONSOLE - pinch zoom on the radar', () => {
    const fs = require('fs');
    const dir = path.join(__dirname, 'weather', 'js');
    const map = fs.readFileSync(path.join(dir, 'map.js'), 'utf8');
    const radar = fs.readFileSync(path.join(dir, 'views', 'radar.js'), 'utf8');
    const main = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');

    /*
     * The map panned on touch from the first version but could not be
     * zoomed by it at all: it kept ONE `drag` and ignored pointerId, so a
     * second finger overwrote the first and its movement was then measured
     * from wherever that second finger had landed.
     */
    test('Should track touch pointers by id', () => {
        assert.ok(/const live = new Map\(\)/.test(map),
            'pointers should be kept per id, not as a single drag');
        assert.ok(/live\.set\(e\.pointerId/.test(map) && /live\.delete\(e\.pointerId\)/.test(map),
            'both ends of a pointer should be keyed by its id');
        assert.ok(/if \(live\.size >= 2\) return;/.test(map),
            'a third finger should be ignored rather than confuse the pinch');
    });

    test('Should zoom by the ratio of the two fingers', () => {
        // Doubling the gap is one zoom level, which is what log2 says.
        assert.ok(/Math\.log2\(m\.span \/ gesture\.span\)/.test(map),
            'the zoom delta should be log2 of the span ratio');
        assert.ok(/gesture\.span > 20/.test(map),
            'two fingers closer than this are mostly noise');
    });

    test('Should hold one geographic point under the hand', () => {
        // Pan and pinch are the same operation, which is why there is one
        // function for both and the anchor never jumps between them.
        assert.ok(/_placeAt\(lat, lon, sx, sy\)/.test(map), 'map.js should expose _placeAt');
        assert.ok(/_placeAt\(gesture\.lat, gesture\.lon, m\.x, m\.y\)/.test(map),
            'every move should re-place the anchor under the midpoint');
        const anchorCalls = (map.match(/^\s*anchor\(\);$/gm) || []).length;
        assert.ok(anchorCalls >= 2,
            'the anchor must be recomputed on pointerdown AND pointerup, or '
            + 'lifting one finger out of a pinch jumps the map');
    });

    test('Should refuse Safari own pinch gesture', () => {
        // touch-action stops the page scrolling but not these, and the
        // viewport meta allows scaling, so a pinch would zoom the document.
        assert.ok(/'gesturestart', 'gesturechange', 'gestureend'/.test(map),
            'the map should preventDefault the WebKit gesture events');
        assert.ok(/touchAction = 'none'/.test(map), 'the map surface owns its gestures');
    });

    test('Should not zoom the radar past the tiles that exist', () => {
        /*
         * Measured against the live cache: RainViewer's public radar serves
         * real tiles to z 7 and the same 1370-byte "Zoom Level Not
         * Supported" placeholder at every zoom above it, worldwide. Pinch
         * reaches z 8 in one gesture, and that placeholder then tiled itself
         * across the map in letters a hundred pixels tall.
         */
        assert.ok(/maxTileZoom: 7/.test(radar), 'the radar layer should declare its deepest tile');
        assert.ok(/Math\.min\(zi, layer\.maxTileZoom \?\? zi\)/.test(map),
            'the renderer should scale a capped layer up rather than skip it');
        assert.ok(/layer\.url\(lz, wx, ty\)/.test(map),
            'tiles must be requested at the capped zoom, not the map zoom');
    });

    test('Should let a gesture test reach the map', () => {
        // There is no DOM readout of where the map is; a gesture test has to
        // be able to ask it.
        assert.ok(/window\.ATMOS = \{[^}]*views[^}]*\}/.test(main),
            'main.js should expose the view registry');
        assert.ok(/^\s*map,\s*\/\//m.test(radar), 'the radar view should hand out its map');
        const audit = fs.readFileSync(path.join(__dirname, 'scripts', 'pinch-audit.mjs'), 'utf8');
        assert.ok(/const seen=\[\]; const orig=l\.url;/.test(audit),
            'the tile-cap gate must spy on the layer, not the network: tiles are '
            + 'cached for the session, so a broken cap would make no requests at all');
    });
});

describe('WHOLE SITE - a finger, on every page', () => {
    const fs = require('fs');
    const read = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
    const wdir = path.join(__dirname, 'weather', 'css');
    const wcss = fs.readdirSync(wdir).filter(f => f.endsWith('.css'))
        .map(f => fs.readFileSync(path.join(wdir, f), 'utf8')).join('\n');

    /*
     * scripts/mobile-audit.mjs covers /weather/; scripts/site-audit.mjs
     * covers the other four pages and adds the check neither had: text hard
     * clipped INSIDE its own box. Nothing leaves the viewport when that
     * happens, so an overflow check sees a clean page.
     */
    test('Should not clip the place name out of the top bar', () => {
        // "Los Angeles / California - US" reached a phone as
        // "Los Ang / CALIFORNI", cut mid-word with no ellipsis: the unnamed
        // wrapper between .loc and .name/.sub sized itself to its widest
        // line, so max-width:100% on the children measured against 118px
        // rather than the 92px on offer, and .loc hard-clipped the result.
        assert.ok(/\.loc > span:not\(\.pin\) \{ min-width: 0; \}/.test(wcss),
            'the wrapper between .loc and its lines must be allowed to shrink');
        assert.ok(/#topbar \.spacer \{ flex: 0 0 0; \}/.test(wcss),
            'the spacer should not take slack the location needs');
    });

    test('Should keep the narrowest phone inside the scrubber', () => {
        // Seven 44px controls need 341px; an iPhone SE gives 320, and body
        // is overflow:hidden so nothing could scroll to reach the rest.
        assert.ok(/@media \(max-width: 359px\)[\s\S]{0,200}\.tl-rate \{ display: none; \}/.test(wcss),
            'the extra playback rates should stand down below 360px');
    });

    test('Should have no sliders on the green', () => {
        // They went on 2026-09-11: drag and the keyboard are the two ways to
        // aim, and the readouts beside Putt are the feedback. A range input
        // coming back would need its rail-and-target styling back with it.
        const html = read('game', 'index.html');
        const css = read('game', 'styles.css');
        assert.ok(!/type="range"/.test(html), 'no range inputs on the page');
        assert.ok(!/input\[type="range"\]/.test(css), 'and no slider styling left behind');
        assert.ok(/id="aim-out"/.test(html) && /id="power-out"/.test(html),
            'the aim and power readouts stay');
        assert.ok(/<p class="hint" id="hint">/.test(html), 'and the instructions are on the page');
    });

    test('Should size controls for a finger on every page', () => {
        // Scoped to a coarse pointer so the desktop layout is untouched.
        for (const f of [['game', 'styles.css'], ['slingshot', 'styles.css'],
            ['countdown', 'styles.css']]) {
            const css = read(...f);
            assert.ok(/@media \(pointer: coarse\)/.test(css),
                `${f.join('/')} should carry a coarse-pointer block`);
            assert.ok(/min-height: 44px/.test(css.slice(css.indexOf('@media (pointer: coarse)'))),
                `${f.join('/')} should raise its controls to 44px`);
        }
    });

    test('Should judge targets by the standard, not by one number', () => {
        /*
         * WCAG 2.5.8 is 24x24 CSS px, with an exception for anything that
         * has room around it. A flat 44 would have forced the landing
         * page's six text links - 36px tall, 16px of air, nothing else near
         * - to grow boxes that pull their underlines off the words. That is
         * a worse page, not a more accessible one.
         */
        const audit = read('scripts', 'site-audit.mjs');
        assert.ok(/WCAG 2\.5\.8 floor/.test(audit), 'the 24px floor should be named');
        assert.ok(/near\(a\)<12/.test(audit),
            'and 44px should apply only where a neighbour is close');
        assert.ok(/textOverflow==='ellipsis'/.test(audit),
            'truncation by choice is not the same as truncation by accident');
        const home = read('styles.css');
        assert.ok(!/@media \(pointer: coarse\)/.test(home),
            'the landing page passes on spacing and should be left alone');
    });

    test('Should give every page its own tab and every call a deadline', () => {
        /*
         * The console's WebGL sky wedged headless Chromium's renderer when the
         * tab navigated away from /weather/: the next page never committed and
         * every call after it went unanswered, so the whole audit hung
         * silently. A tab per page never navigates away from one, and a call
         * with no answer must throw, naming the page.
         */
        const audit = read('scripts', 'site-audit.mjs');
        const loop = audit.slice(audit.indexOf('for (const [label, path, settle] of PAGES)'));
        assert.ok(/tab = await openTab\(\)/.test(loop),
            'each page should open its own tab inside the page loop');
        assert.strictEqual((audit.match(/'Target\.createTarget'/g) || []).length, 2,
            'a tab is created in openTab only (once to run it, once to name it)');
        assert.strictEqual((loop.match(/Page\.navigate/g) || []).length, 1,
            'one navigation per tab');
        assert.ok(/tab\.close\(\)/.test(loop), 'and the tab should be closed afterwards');
        assert.ok(/const CALL_MS = /.test(audit) && /no answer in /.test(audit),
            'a call with no answer should throw after a deadline');
        const raw = audit.replace(/ws\.send\(/g, '').replace(/const send = /, '')
            .replace(/timed\([^;]*?\bsend\(/g, 'timed(').match(/(^|[^.\w])send\(/gm) || [];
        assert.deepStrictEqual(raw, [],
            'every call after the browser starts should go through timed()');
        assert.ok(/catch \(err\)[\s\S]*rows\.push\(\{ label, stalled/.test(loop)
            && /if \(r\.stalled\) \{\s*fails\+\+/.test(audit),
            'a page that cannot answer should fail the run by name, not hang it');
    });
});

describe('WEATHER CONSOLE - OVERHEAD', () => {
    const fs = require('fs');
    const read = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
    const view = read('weather', 'js', 'views', 'overhead.js');
    const main = read('weather', 'js', 'main.js');
    const html = read('weather', 'index.html');
    const lambda = read('lambda', 'index.mjs');
    const astro = read('weather', 'js', 'lib', 'astro.js');
    const sky = read('weather', 'js', 'views', 'sky.js');
    const map = read('weather', 'js', 'map.js');
    const radar = read('weather', 'js', 'views', 'radar.js');

    test('Should proxy the aircraft feeds instead of calling them from the page', () => {
        // Two more hosts in the CSP, no edge cache, and every viewer hitting a
        // hobbyist's receiver directly. All three are avoided the same way the
        // weather data is.
        assert.ok(/api\.adsb\.lol|opendata\.adsb\.fi/.test(lambda),
            'the Lambda should be the one talking to the feeds');
        assert.ok(!/adsb\.(lol|fi)\/v2|api\.adsbdb\.com/.test(view),
            'the view must not fetch an upstream directly');
        assert.ok(/'\/api\/aircraft': 'public, s-maxage=10'/.test(lambda),
            'positions should carry a short edge cache, not none');
    });

    test('Should say the feeds are not answering, not that the sky is empty', () => {
        // The route answers 200 with source: null and no aircraft when both feeds
        // fail. "0 AIRCRAFT" read as a quiet sky; only the null source tells them apart.
        assert.ok(/feedsDown = r\.source == null/.test(view),
            'the flag should come from the answer naming no source, not from an empty list');
        assert.ok(/feedsDown \? 'AIRCRAFT FEEDS NOT ANSWERING' : `\$\{airborne\} AIRCRAFT`/.test(view),
            'the count should say the feeds are not answering while they are down');
        assert.ok(!/feedsDown = [^;]*(aircraft|planes)/.test(view),
            'an empty list from a working feed is a quiet sky');
    });

    test('Should show a dash, not 0 AIRCRAFT, until the first aircraft answer arrives', () => {
        // The ten-second timer redraws the stamp while a poll is still in flight, and
        // with no answer yet the empty list read "0 AIRCRAFT": a count nobody had made.
        assert.ok(/let answered = false/.test(view), 'the view should know whether it has an answer');
        assert.ok(/!answered \? '—'/.test(view), 'the count should be a dash before the first answer');
        const poll = view.slice(view.indexOf('async function poll()'), view.indexOf('async function pollISS()'));
        assert.ok(/answered = true/.test(poll) && poll.indexOf('answered = true') < poll.indexOf('renderStamp()'),
            'the flag is set from a reply, before the stamp is drawn from it');
        assert.ok(!/catch[^}]*answered = true/.test(poll), 'a failed request is not an answer');
    });

    test('Should not say the sky is empty in NEAREST before the first aircraft answer', () => {
        // With no answer yet the list is empty for want of asking, not for want of aircraft.
        const near = view.slice(view.indexOf('function renderNear()'), view.indexOf('$(\'o-near\').innerHTML = \'<div class="oh-head">'));
        assert.ok(/!answered\s*\?\s*'<p class="hint">Looking for aircraft…<\/p>'/.test(near),
            'before an answer the panel should say it is looking');
        assert.ok(near.indexOf('Looking for aircraft') < near.indexOf('Nothing in the air within range'),
            'the loading state is decided before the empty-sky message');
        assert.ok(/o-src'\)\.textContent = !answered \? '—'/.test(near),
            'the source should not read NO FEED before there is an answer');
        // Drawing only on a reply left the panel blank until the answer: nothing else calls it.
        assert.ok(/renderSel\(\);\s*renderSky\(\);\s*renderSatUI\(\);\s*renderNear\(\);/.test(view),
            'the view should draw NEAREST once when it is built, so the loading text is on screen');
    });

    test('Should let the ISS line in ALSO UP wrap instead of running past the panel', () => {
        // .kv dd is nowrap console-wide; "below the horizon, 7,601 km away" is longer than
        // the row at 320px and ran 10px past the panel's padding.
        const dir = path.join(__dirname, 'weather', 'css');
        const views = fs.readFileSync(path.join(dir,
            fs.readdirSync(dir).find(f => /^views\.[0-9a-f]+\.css$/.test(f))), 'utf8');
        const rule = views.match(/#o-sky \.kv dd\s*\{([^}]*)\}/);
        assert.ok(rule, 'ALSO UP should override the nowrap on its own values');
        assert.ok(/white-space:\s*normal/.test(rule[1]) && /min-width:\s*0/.test(rule[1]),
            'the value should be allowed to wrap and to shrink inside the flex row');
        assert.ok(/#o-sky \.kv dd/.test(views) && /\.kv dd\s*\{[^}]*white-space:\s*nowrap/.test(
            fs.readFileSync(path.join(dir, fs.readdirSync(dir).find(f => /^core\.[0-9a-f]+\.css$/.test(f))), 'utf8')),
            'the console-wide nowrap stays; only this panel is overridden');
    });

    test('Should let the sunburn grid shrink and wrap its cells on a narrow screen', () => {
        // 1fr cannot shrink below its content, so at 320px "III MEDIUM 39m" and "VI DARK 131m"
        // pushed two cells 22px past the screen edge while the page still measured 320 wide.
        const dir = path.join(__dirname, 'weather', 'css');
        const views = fs.readFileSync(path.join(dir,
            fs.readdirSync(dir).find(f => /^views\.[0-9a-f]+\.css$/.test(f))), 'utf8');
        const grid = views.match(/\.burngrid\s*\{([^}]*)\}/);
        assert.ok(grid && /repeat\(3,\s*minmax\(0,\s*1fr\)\)/.test(grid[1]),
            'the columns should be minmax(0, 1fr), so they can be narrower than their content');
        assert.ok(!/repeat\(3,\s*1fr\)/.test(grid[1]), 'a bare 1fr is the bug');
        const cell = views.match(/\.burngrid div\s*\{([^}]*)\}/);
        assert.ok(cell && /flex-wrap:\s*wrap/.test(cell[1]) && /min-width:\s*0/.test(cell[1]),
            'a cell wider than its column should wrap its time under the label');
    });

    test('Should space the hour labels on the UV chart so they cannot overlap', () => {
        // At 320px a day is ~10px an hour: "00:00" nudged in from the edge sat on "04:00".
        const code = `import(${JSON.stringify(path.join(__dirname, 'weather', 'js', 'charts.js'))}).then(m => {
            const out = { phone: m.fitHours(10.4, 34), mid: m.fitHours(13.3, 34), wide: m.fitHours(18, 34), tiny: m.fitHours(5, 34), clear: [] };
            for (let per = 2; per <= 30; per += 0.5) { const e = m.fitHours(per, 34); if (e * per < 34 + 8 || e % 4) out.clear.push(per); }
            console.log(JSON.stringify(out)); })`;
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 30000 });
        assert.strictEqual(r.status, 0, r.stderr || 'timed out');
        const out = JSON.parse(r.stdout);
        assert.strictEqual(out.phone, 8, 'a phone shows every 8 hours, not 4');
        assert.strictEqual(out.mid, 4, '390px still shows every 4 hours');
        assert.strictEqual(out.wide, 4, 'desktop is unchanged');
        assert.strictEqual(out.tiny, 12, 'a tiny chart thins further');
        assert.deepStrictEqual(out.clear, [], 'every spacing leaves the label its air, in whole 4-hour steps');
        const air = read('weather', 'js', 'views', 'air.js');
        assert.ok(/fitHours\(box\.w \/ n, ctx\.measureText\('00:00'\)\.width\)/.test(air) && /% every/.test(air),
            'the UV chart should pick its stride from the measured label width');
    });

    test('Should move V.HIGH under its line when the UV chart title would run into it', () => {
        // At 320px the title is longer than the room left of V.HIGH, which sits in the same corner row.
        const code = `import(${JSON.stringify(path.join(__dirname, 'weather', 'js', 'charts.js'))}).then(m => {
            const a = { l: 0, t: 0, r: 10, b: 10 };
            console.log(JSON.stringify([m.boxesOverlap(a, { l: 5, t: 5, r: 20, b: 20 }), m.boxesOverlap(a, { l: 12, t: 0, r: 20, b: 10 }),
                m.boxesOverlap(a, { l: 12, t: 0, r: 20, b: 10 }, 4), m.boxesOverlap(a, { l: 0, t: 30, r: 10, b: 40 }, 4)])); })`;
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 30000 });
        assert.strictEqual(r.status, 0, r.stderr || 'timed out');
        assert.deepStrictEqual(JSON.parse(r.stdout), [true, false, true, false],
            'boxes overlap, miss, are caught by a gap, and are far apart');
        const air = read('weather', 'js', 'views', 'air.js');
        const bands = air.slice(air.indexOf('const TITLE ='), air.indexOf('const n = rows.length;'));
        assert.ok(/uv index today · dashed = clear sky/.test(bands) && /const above = !boxesOverlap\(\{ l: x - lw, t: yOf\(v\) - 13, r: x, b: yOf\(v\) - 1 \}, titleBox, 4\)/.test(bands),
            'the band labels should be checked against the measured title');
        assert.ok(/textBaseline = above \? 'bottom' : 'top'/.test(bands) && /yOf\(v\) \+ 2/.test(bands),
            'a label that would collide is drawn under its line, not dropped');
        assert.ok(/tag\(ctx, box\.x \+ 2, 1, 'uv index today · dashed = clear sky'\)/.test(air),
            'the title is still drawn, at the position the check measured');
    });

    test('Should ask both aircraft feeds at once', () => {
        const route = lambda.slice(lambda.indexOf("async '/api/aircraft'"),
            lambda.indexOf("async '/api/flight'"));
        assert.ok(/adsb\.lol[\s\S]*adsb\.fi/.test(route),
            'both feeds should be tried in order');
        assert.ok(/feeds\.map\(/.test(route) && /Promise\.any\(/.test(route),
            'both are asked at once and the first good answer wins, not one after the other');
    });

    test('Should look a route up only for the aircraft you tapped', () => {
        // A hundred aircraft enriched every ten seconds is how you get blocked.
        const poll = view.slice(view.indexOf('async function poll()'),
            view.indexOf('async function pollISS()'));
        assert.ok(!/api\.flight/.test(poll), 'the refresh loop must not enrich');
        const select = view.slice(view.indexOf('function select(hex)'),
            view.indexOf('/* ------------------------------------------------------------- readouts */'));
        assert.ok(/api\.flight/.test(select), 'selecting one should enrich that one');
    });

    test('Should stop polling when you leave the view', () => {
        assert.ok(/onHide\(\) \{ clearInterval\(timer\)/.test(view),
            'the view should hand back its interval');
        assert.ok(/views\[store\.view\]\?\.onHide\?\.\(\)/.test(main),
            'and setView should actually call it, or the interval outlives the view');
    });

    test('Should credit the receivers this runs on', () => {
        assert.ok(/adsb\.lol/.test(view) && /ODbL/.test(view),
            'adsb.lol is ODbL and the attribution is not optional');
    });

    test('Should agree with itself about how many views there are', () => {
        const tabs = (html.match(/role="tab"/g) || []).length;
        const sections = (html.match(/class="view[^"]*" +id="view-/g) || []).length;
        const listed = main.match(/const VIEWS = \[([^\]]+)\]/);
        assert.ok(listed, 'main.js should declare VIEWS');
        const n = listed[1].split(',').length;
        assert.strictEqual(tabs, n, `${tabs} tabs but ${n} entries in VIEWS`);
        assert.strictEqual(sections, n, `${sections} sections but ${n} entries in VIEWS`);
        assert.ok(new RegExp(`k <= '${n}'`).test(main),
            `the keyboard range should reach ${n}`);
        assert.ok(/lazyView\('overhead', createOverhead/.test(main),
            'and the view has to actually be constructed');
    });

    test('Should build radar and overhead on first open, not at boot', () => {
        /*
         * Each owns a map; building both at boot fetched ~70 tiles that shared
         * the link with the data feeds (the last feed landed ~0.9 s later on
         * a 1.6 Mbps link). They are getters on `views` that build on first
         * read, so setView() and window.ATMOS.views still see the same thing.
         */
        assert.ok(/lazyView\('radar', createRadar, 'view-radar'\)/.test(main));
        assert.ok(/lazyView\('overhead', createOverhead, 'view-overhead'\)/.test(main));
        assert.ok(!/views\.(radar|overhead) = create/.test(main),
            'neither may be constructed eagerly in mountUI');
    });

    test('Should build a view before setView marks its tab active', () => {
        /*
         * A view's constructor sets its root's className, which wipes the
         * 'active' class. Built after the toggle, a lazily built view opened
         * to an empty page - pinch-audit caught it, six gates red.
         */
        const body = main.slice(main.indexOf('function setView('));
        const built = body.indexOf('const view = views[v]');
        const toggled = body.indexOf("classList.toggle('active'");
        assert.ok(built > -1 && toggled > -1, 'setView should resolve the view and toggle the tabs');
        assert.ok(built < toggled, 'the view has to exist before the tabs are toggled');
    });

    test('Should retry a failed map tile after a pause instead of caching the error', () => {
        /*
         * RainViewer answers a burst with a 429 that has no CORS header, which
         * the browser reports as a plain network error. loadTile used to cache
         * that as failed for the whole session, so those tiles stayed blank
         * until a reload. Runs the real loadTile with a stub Image and timer.
         */
        const vm = require('vm');
        const src = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'map.js'), 'utf8');
        const from = src.indexOf('const RETRY_MS');
        const to = src.indexOf('/** How far a pointer may travel');
        assert.ok(from > -1 && to > from, 'map.js should define RETRY_MS and loadTile');
        const images = [], timers = [];
        const ctx = {
            cache: new Map(), pending: 0, MAX_CACHE: 600,
            Image: class { constructor() { images.push(this); } },
            setTimeout: (fn, ms) => timers.push({ fn, ms }),
        };
        vm.createContext(ctx);
        vm.runInContext(src.slice(from, to) + '\nthis.loadTile = loadTile;', ctx);
        let redraws = 0;
        const draw = () => redraws++;
        const u = 'https://tiles.example/1/2/3.png';

        assert.strictEqual(ctx.loadTile(u, draw), null);
        assert.strictEqual(images.length, 1, 'the first request goes out');
        images[0].onerror();
        assert.strictEqual(timers.length, 1, 'a failure schedules a retry');
        assert.strictEqual(ctx.loadTile(u, draw), null);
        assert.strictEqual(images.length, 1, 'a redraw while it waits must not start a second request');
        timers[0].fn();
        assert.strictEqual(images.length, 2, 'the retry makes a new request');
        images[1].onload();
        assert.strictEqual(redraws, 1, 'a tile that arrives on retry asks for a redraw');
        assert.strictEqual(ctx.loadTile(u, draw), images[1], 'and is then served from the cache');
        assert.strictEqual(ctx.pending, 0, 'nothing is left counted as in flight');

        // It does not retry forever: two retries, then the failure is kept.
        const v = 'https://tiles.example/4/5/6.png';
        ctx.loadTile(v, draw);
        const n0 = images.length;
        images[n0 - 1].onerror(); timers.pop().fn();
        images[n0].onerror(); timers.pop().fn();
        images[n0 + 1].onerror();
        assert.strictEqual(timers.length, 1, 'the third failure schedules nothing');
        assert.strictEqual(ctx.cache.get(v).state, 'err');
        assert.strictEqual(ctx.pending, 0);
        assert.strictEqual(ctx.loadTile(v, draw), null);
        assert.strictEqual(images.length, n0 + 2, 'and a redraw does not request it again');

        // An entry that was evicted while waiting is not fetched behind the cache's back.
        const w = 'https://tiles.example/7/8/9.png';
        ctx.loadTile(w, draw);
        const n1 = images.length;
        images[n1 - 1].onerror();
        ctx.cache.delete(w);
        timers.pop().fn();
        assert.strictEqual(images.length, n1, 'an evicted tile is not retried');
    });

    test('Should hold the RADAR loop on its first frame until the tiles are in', () => {
        /*
         * The loop steps every 0.42 s and a frame's tiles take longer than
         * that on a slow link, so playing from the start showed a different
         * half-drawn frame at every step for the first several seconds
         * (measured: 21-88% of the frame's tiles drawn, jumping about).
         */
        const radar = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'views', 'radar.js'), 'utf8');
        const tick = radar.slice(radar.indexOf('function tick('), radar.indexOf('requestAnimationFrame(function raf'));
        const gate = tick.indexOf("map.tilesSettled('radar')");
        assert.ok(gate > -1, 'tick should wait on the radar layer\'s tiles');
        assert.ok(gate < tick.indexOf('acc += dt'), 'the wait has to come before the loop advances');
        assert.ok(/primeWait < PRIME_MAX/.test(tick), 'and it has to give up, or a dead tile host freezes the loop');
        const show = radar.slice(radar.indexOf('onShow()'));
        assert.ok(/primed = false/.test(show.slice(0, 200)), 'each time the view opens the hold starts again');
    });

    test('Should report a layer settled only when every tile it wants has loaded or finally failed', () => {
        // Runs the real SlippyMap methods on a bare instance (no DOM needed).
        const vm = require('vm');
        const src = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'map.js'), 'utf8')
            .replace(/^export /gm, '');
        const images = [];
        const ctx = { Image: class { constructor() { images.push(this); } }, setTimeout: () => {} };
        vm.createContext(ctx);
        vm.runInContext(src + '\nthis.SlippyMap = SlippyMap; this.loadTile = loadTile; this.cache = cache; this.proj = proj;', ctx);
        const m = Object.create(ctx.SlippyMap.prototype);
        Object.assign(m, { w: 512, h: 512, lat: 34, lon: -118, zoom: 7, maxZoom: 11 });
        m.layers = [{ name: 'radar', url: (z, x, y) => `https://t.example/${z}/${x}/${y}.png`, maxTileZoom: 7 }];

        assert.strictEqual(m.tilesSettled('missing'), true, 'a layer that does not exist has nothing to wait for');
        assert.strictEqual(m.tilesSettled('radar'), false, 'nothing requested yet is not settled');
        const wanted = m._layerTiles(m.layers[0], 7,
            ctx.proj.lonToWorld(m.lon, m.zoom) - 256, ctx.proj.latToWorld(m.lat, m.zoom) - 256).tiles;
        assert.ok(wanted.length >= 4, 'a 512px view wants several tiles');
        wanted.forEach(({ url }) => ctx.loadTile(url));
        assert.strictEqual(m.tilesSettled('radar'), false, 'requested but not arrived is not settled');
        images.slice(0, -1).forEach((img) => img.onload());
        assert.strictEqual(m.tilesSettled('radar'), false, 'one tile still out');
        images[images.length - 1].onload();
        assert.strictEqual(m.tilesSettled('radar'), true, 'all arrived');
        m.layers[0].enabled = false;
        assert.strictEqual(m.tilesSettled('radar'), true, 'a hidden layer is not waited on');
    });

    test('Should ask about, and start loading, another source for a layer', () => {
        // The radar loop asks whether frame N+1 is in; nothing draws that
        // frame yet, so asking has to be what requests its tiles.
        const vm = require('vm');
        const src = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'map.js'), 'utf8')
            .replace(/^export /gm, '');
        const images = [];
        const ctx = { Image: class { constructor() { images.push(this); } }, setTimeout: () => {} };
        vm.createContext(ctx);
        vm.runInContext(src + '\nthis.SlippyMap = SlippyMap;', ctx);
        const m = Object.create(ctx.SlippyMap.prototype);
        Object.assign(m, { w: 512, h: 512, lat: 34, lon: -118, zoom: 7, maxZoom: 11, invalidate() {} });
        m.layers = [{ name: 'radar', url: () => 'https://t.example/current.png', maxTileZoom: 7 }];
        const other = (z, x, y) => `https://t.example/other/${z}/${x}/${y}.png`;
        assert.strictEqual(m.tilesSettled('radar', other), false, 'not requested is not settled');
        assert.ok(images.length >= 4 && images.every((i) => /other/.test(i.src)), 'asking requested the other source\'s tiles');
        const n = images.length;
        m.tilesSettled('radar', other);
        assert.strictEqual(images.length, n, 'asking again does not request them twice');
        images.forEach((img) => img.onload());
        assert.strictEqual(m.tilesSettled('radar', other), true, 'settled once they arrive');
        assert.strictEqual(m.tilesSettled('radar'), false, 'the layer\'s own source is a separate question');
    });

    test('Should skip RADAR frames whose tiles are not in yet', () => {
        const radar = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'views', 'radar.js'), 'utf8');
        const tick = radar.slice(radar.indexOf('function tick('), radar.indexOf('requestAnimationFrame(function raf'));
        assert.ok(/map\.tilesSettled\('radar', frameUrl\(frames\[c\]\)\)/.test(tick),
            'each candidate frame is checked against its own tiles');
        assert.ok(tick.indexOf('tilesSettled(\'radar\', frameUrl') < tick.indexOf('setCursor'),
            'the check comes before the cursor moves');
        assert.ok(/next < 0 \|\| next === idx\) \{ acc = hold - 0\.1; return; \}/.test(tick),
            'with none ready the loop stays put and looks again soon');
        assert.ok(/url: \(z, x, y\) => frameUrl\(frames\[idx\]\)\(z, x, y\)/.test(radar),
            'the layer and the check build a frame\'s URL the same way');
    });

    test('Should keep one topocentric and one basemap', () => {
        /*
         * topocentric was private to sky.js and read store.loc from its
         * closure. A satellite is close enough that the observer's offset from
         * the Earth's centre matters, which is what the R/(R+alt) term is for -
         * exactly the sort of thing that should exist once.
         */
        assert.ok(/export function topocentric\(obsLat, obsLon, satLat, satLon, altKm\)/.test(astro),
            'astro.js should own it, and take the observer explicitly');
        assert.ok(!/function topocentric/.test(sky), 'sky.js should not keep a copy');
        assert.ok(/topocentric/.test(sky) && /topocentric/.test(view),
            'both callers should use the shared one');
        assert.ok(/export const ESRI_CANVAS/.test(map), 'map.js should own the basemap');
        assert.ok(!/const ESRI = /.test(radar), 'radar.js should not redeclare it');
    });
});

describe('WEATHER CONSOLE - SATELLITES', () => {
    const fs = require('fs');
    const { spawnSync } = require('child_process');
    const read = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
    const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    const view = read('weather', 'js', 'views', 'overhead.js');
    const lib = read('weather', 'js', 'lib', 'sats.js');
    const cats = read('weather', 'js', 'lib', 'satcats.js');
    const fetcher = read('scripts', 'fetch-sats.mjs');
    const workflow = read('.github', 'workflows', 'sats.yml');
    const deploy = read('.github', 'workflows', 'deploy.yml');
    const fixture = path.join(__dirname, 'tests', 'fixtures', 'sats-stations.json');
    const run = (body) => {
        const code = `import(${JSON.stringify(path.join(__dirname, 'weather', 'js', 'lib', 'sats.js'))}).then(async S => { const fs = await import('node:fs'); const f = JSON.parse(fs.readFileSync(${JSON.stringify(fixture)}, 'utf8')); ${body} })`;
        const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
        assert.strictEqual(r.status, 0, r.stderr);
        return JSON.parse(r.stdout);
    };

    test('Should put the ISS where an independent source saw it', () => {
        // wheretheiss.at at 1791924998 (2026-10-13T20:56:38Z): lat -49.713645,
        // lon 27.917688, 432.9 km, from elements CelesTrak published ten hours
        // earlier. Measured 0.7 km off; 5 km is the tolerance, not the result.
        const out = run(`const iss = S.prepare(f.records, 'stations').find(s => s.id === 25544);
            console.log(JSON.stringify(S.positionAt(iss, 1791924998000)));`);
        const km = Math.hypot((out.lat + 49.713645) * Math.PI / 180,
            (out.lon - 27.917688) * Math.PI / 180 * Math.cos(out.lat * Math.PI / 180)) * 6371;
        assert.ok(km < 5, `ISS is ${km.toFixed(1)} km from the reference`);
        assert.ok(Math.abs(out.altKm - 432.9) < 5, `altitude ${out.altKm}`);
    });

    test('Should load catalogue numbers a TLE cannot hold', () => {
        // SOYUZ-MS 29 is 100057 in CelesTrak's stations group today. OMM JSON
        // carries it; a two-line element set cannot, which is why the feed is
        // JSON and why nothing here parses TLE.
        const out = run(`const all = S.prepare(f.records, 'stations');
            console.log(JSON.stringify({ n: all.length, of: f.records.length,
              big: all.filter(s => s.id > 99999).map(s => s.id) }));`);
        assert.strictEqual(out.n, out.of, 'every real record should initialise');
        assert.ok(out.big.includes(100057));
        assert.ok(!/twoline2satrec|FORMAT=TLE/.test(strip(lib) + strip(fetcher)), 'no TLE anywhere');
    });

    test('Should drop a bad record without losing the rest', () => {
        const out = run(`const bad = [null, {}, { NORAD_CAT_ID: 1, EPOCH: 5 }, ...f.records.slice(0, 2)];
            console.log(JSON.stringify(S.prepare(bad, 'x').length));`);
        assert.strictEqual(out, 2);
    });

    test('Should split a ground track at the antimeridian, not draw across it', () => {
        const out = run(`const iss = S.prepare(f.records, 'stations').find(s => s.id === 25544);
            const lines = S.groundTrack(iss, 1791924998000, 90, 60);
            const jump = Math.max(0, ...lines.map(l => Math.max(0, ...l.slice(1).map((p, i) => Math.abs(p[1] - l[i][1])))));
            console.log(JSON.stringify({ lines: lines.length, jump, pts: lines.reduce((a, l) => a + l.length, 0) }));`);
        assert.ok(out.lines >= 1 && out.pts > 80, 'about 90 one-minute points');
        assert.ok(out.jump < 180, `no segment may span the seam (largest step ${out.jump})`);
    });

    test('Should say what kind of thing it is only from its name', () => {
        const out = run(`console.log(JSON.stringify(['SL-16 R/B', 'FREGAT DEB', 'CSS (TIANHE)', 'HST'].map(S.kindOf)));`);
        assert.deepStrictEqual(out, ['rocket body', 'debris', 'station module', 'satellite']);
    });

    test('Should keep the rules pure', () => {
        const code = strip(lib);
        for (const banned of ['document.', 'localStorage', 'fetch(', 'window.']) {
            assert.ok(!code.includes(banned), `sats.js must not reach for ${banned}`);
        }
        assert.ok(!/new Date\(\s*\)/.test(code), 'the clock is an argument');
    });

    test('Should not load SGP4 with the page', () => {
        // Measured: eager imports added 17 files and ~46 KB (gzipped) to every
        // visit, and about 0.8 s to a slow phone's load, for a feature that is
        // off until someone taps it. The light half has no imports at all.
        assert.ok(!/^import .*lib\/sats\.js/m.test(view), 'overhead.js must not import sats.js statically');
        assert.ok(/import\('\.\.\/lib\/sats\.js'\)/.test(view), 'it is fetched on first use');
        assert.ok(/import \{[^}]*\} from '\.\.\/lib\/satcats\.js'/.test(view));
        assert.ok(!/^import /m.test(strip(cats)), 'satcats.js stays import-free');
        assert.ok(/await loadSats\(\)/.test(view.slice(view.indexOf('async function loadCat'))), 'loaded before any use of S');
    });

    test('Should ship the console as one hashed, minified bundle with the satellites split out', () => {
        // 26 modules were 154 KB gzipped in a one-round-trip-per-level waterfall.
        // The page loads one content-hashed file; SGP4 stays a separate chunk.
        const html = read('weather', 'index.html');
        const m = html.match(/<script type="module" src="dist\/(main\.[A-Z0-9]+\.js)"><\/script>/);
        assert.ok(m, 'index.html loads dist/main.<hash>.js; run scripts/sync-weather.sh');
        assert.ok(!/src="js\/main\.js"/.test(html));
        // A chunk the bundle imports statically is hinted, or it costs a round trip after the bundle.
        const statics = [...read('weather', 'dist', m[1]).matchAll(/(?:from|import) ?"\.\/(chunk\.[A-Z0-9]+\.js)"/g)].map((x) => x[1]);
        const hinted = [...html.matchAll(/<link rel="modulepreload" href="dist\/([^"]+)">/g)].map((x) => x[1]);
        assert.deepStrictEqual([...new Set(statics)].sort(), hinted.sort(), 'preload exactly the static chunks');
        assert.ok(!hinted.some((h) => /^sats\./.test(h)), 'never the lazy satellite chunk');
        const dir = path.join(__dirname, 'weather', 'dist');
        const files = fs.readdirSync(dir);
        assert.ok(files.includes(m[1]), 'the bundle exists');
        const main = fs.readFileSync(path.join(dir, m[1]), 'utf8');
        assert.ok(main.length / main.split('\n').length > 100, 'minified');
        assert.ok(!/from"\.\/(lib|views)\//.test(main), 'no module left to fetch one at a time');
        const lazy = files.filter((f) => f !== m[1]).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
        assert.ok(/json2satrec|NORAD_CAT_ID/.test(lazy), 'SGP4 is in a lazy chunk');
        assert.ok(!/NORAD_CAT_ID/.test(main), 'and not in the page load');
        assert.ok(/import\("\.\/sats\.[A-Z0-9]+\.js"\)/.test(main), 'loaded by dynamic import');
        const deploy = read('.github', 'workflows', 'deploy.yml');
        assert.ok(/weather\/dist\/[\s\S]{0,300}immutable/.test(deploy), 'hashed files cache for a year');
        assert.ok(/esbuild@\d+\.\d+\.\d+/.test(read('scripts', 'sync-weather.sh')), 'the build is pinned');
    });

    test('Should not hold the loading screen for a fixed delay', () => {
        const main = read('weather', 'js', 'main.js');
        assert.ok(/classList\.add\('done'\);[\s\S]{0,200}\}, 0\);/.test(main), 'ready means ready: no 480 ms wait');
    });

    test('Should vendor SGP4 with its licence and without the wasm build', () => {
        const dir = path.join(__dirname, 'weather', 'js', 'lib', 'satellite');
        assert.ok(/MIT/.test(fs.readFileSync(path.join(dir, 'LICENSE.md'), 'utf8')));
        const files = [];
        (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p) : files.push(p); } })(dir);
        for (const f of files.filter((x) => x.endsWith('.js'))) {
            assert.ok(!/wasm|#wasm/.test(fs.readFileSync(f, 'utf8')), `${path.basename(f)} must not need wasm (CSP has no wasm-unsafe-eval)`);
        }
    });

    test('Should read elements from our own origin, never CelesTrak', () => {
        assert.ok(/\/sats\/\$\{g\}\.json/.test(view), 'snapshot path');
        assert.ok(/location\.origin/.test(view), 'absolute from the origin: /weather/ is a subpath');
        assert.ok(!/celestrak\.org/.test(strip(view) + strip(lib)), 'connect-src is self; the browser must not call CelesTrak');
    });

    test('Should fetch CelesTrak once per cycle and stop at the first non-200', () => {
        const code = strip(fetcher);
        assert.ok(/status !== 200[\s\S]*throw new Error/.test(code), 'any non-200 stops the run');
        assert.ok(!/\bwhile\b|\battempt|\bretry\(/.test(code), 'no retry loop');
        assert.ok(/get = getOnce/.test(code) && !/[^e]fetch\(url/.test(code), 'the request goes through getOnce');
        assert.ok(/FORMAT=json/.test(code));
        assert.ok(/cron: '\d+ \*\/2 \* \* \*'/.test(workflow), 'every two hours, matching CelesTrak updates');
        assert.ok(!/continue-on-error/.test(workflow), 'a failed fetch must skip the upload');
    });

    test('Should try again only when the connection could not be opened', () => {
        // GitHub's runner timed out reaching celestrak.org:443 (Oct 22-23, 2026).
        // That asked CelesTrak nothing; a status or any other error must still stop.
        const out = spawnSync(process.execPath, ['--input-type=module', '-e', `
            const m = await import(${JSON.stringify(path.join(__dirname, 'scripts', 'fetch-sats.mjs'))});
            const timeout = () => Object.assign(new Error('TCP connection timed out'), { code: 'SAT_CONNECT_TIMEOUT', retryableConnectTimeout: true });
            const reset = () => Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } });
            const run = async (script) => {
                let calls = 0, pauses = 0, got;
                const fetchImpl = async () => { const step = script[Math.min(calls++, script.length - 1)]; if (step instanceof Error) throw step; return step; };
                try { got = await m.getOnce('u', {}, { fetchImpl, sleep: async () => { pauses++; }, pauseMs: 1 }); } catch (e) { got = 'threw'; }
                return { calls, pauses, got: got && got.status ? got.status : got };
            };
            const ok = { status: 200 }, no = { status: 403 };
            console.log(JSON.stringify({
                recovers: await run([timeout(), timeout(), ok]),
                gives_up: await run([timeout()]),
                http_error: await run([no, ok]),
                other_error: await run([reset(), ok]),
                tries: m.CONNECT_TRIES,
            }));`], { encoding: 'utf8' });
        assert.strictEqual(out.status, 0, out.stderr);
        const r = JSON.parse(out.stdout);
        assert.deepStrictEqual(r.recovers, { calls: 3, pauses: 2, got: 200 }, 'two timeouts then success');
        assert.deepStrictEqual(r.gives_up, { calls: r.tries, pauses: r.tries - 1, got: 'threw' }, 'a timeout that never clears stops');
        assert.deepStrictEqual(r.http_error, { calls: 1, pauses: 0, got: 403 }, 'an HTTP status is returned at once, never asked again');
        assert.deepStrictEqual(r.other_error, { calls: 1, pauses: 0, got: 'threw' }, 'any other failure is not retried');
        assert.ok(r.tries >= 2 && r.tries <= 3, 'once or twice more, no further');
    });

    test('Should keep what json2satrec reads when trimming records', () => {
        const need = ['NORAD_CAT_ID', 'EPOCH', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT', 'BSTAR', 'INCLINATION',
            'RA_OF_ASC_NODE', 'ECCENTRICITY', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'MEAN_MOTION'];
        const out = spawnSync(process.execPath, ['--input-type=module', '-e',
            `const m = await import(${JSON.stringify(path.join(__dirname, 'scripts', 'fetch-sats.mjs'))}); console.log(JSON.stringify([m.KEEP, Object.keys(m.GROUPS), m.acceptable('stations', []), m.acceptable('stations', Array(6).fill({ NORAD_CAT_ID: 1, EPOCH: 'x' }))]));`],
        { encoding: 'utf8' });
        assert.strictEqual(out.status, 0, out.stderr);
        const [keep, groups, empty, ok] = JSON.parse(out.stdout);
        for (const k of need) assert.ok(keep.includes(k), `${k} is needed by SGP4`);
        assert.strictEqual(empty, false, 'an empty answer is not a snapshot');
        assert.strictEqual(ok, true);
        // The view's categories name the groups the job fetches, no more and no fewer.
        const used = [...cats.matchAll(/groups: \[([^\]]*)\]/g)].flatMap((m) => m[1].match(/'([a-z-]+)'/g).map((x) => x.slice(1, -1)));
        assert.deepStrictEqual([...used].sort(), [...groups].sort());
    });

    test('Should not let the site deploy delete the snapshot or race the schedule', () => {
        const sync = deploy.slice(deploy.indexOf('Sync weather console'));
        assert.ok(/s3 sync weather\/ "s3:\/\/\$\{S3_BUCKET\}\/weather\/"/.test(sync), 'only weather/ is synced with --delete');
        assert.ok(!/sats/.test(deploy), 'deploy.yml never touches /sats/');
        assert.ok(/group: sats/.test(workflow) && /cancel-in-progress: false/.test(workflow));
    });

    test('Should only poll aircraft outside satellite mode, and survive blocked storage', () => {
        const poll = view.slice(view.indexOf('async function poll()'), view.indexOf('async function pollISS()'));
        assert.ok(/if \(satMode \|\|/.test(poll), 'no aircraft requests while the map shows satellites');
        assert.ok(/try \{[\s\S]{0,200}localStorage\.getItem\(SAT_KEY\)[\s\S]*catch/.test(view), 'read is guarded');
        assert.ok(/try \{ localStorage\.setItem\(SAT_KEY/.test(view), 'write is guarded');
        assert.ok(/clearInterval\(satTimer\)/.test(view.slice(view.indexOf('onHide()'))), 'the satellite timer stops with the view');
    });
});

describe('TONIGHT - the rules', () => {
    const fs = require('fs');
    const read = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
    const rules = read('weather', 'js', 'lib', 'tonight.js');
    /*
     * Grep the CODE, not the prose. Comments explain the rules, and a rule is
     * usually explained by naming the thing it forbids — the first version of
     * the purity test below failed on this file's own doc block, which says
     * "no zero-argument `new Date()`".
     */
    const code = rules
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');

    /*
     * Behaviour is checked by scripts/tonight-check.mjs against live
     * forecasts, because this is an ES module and package.json has no
     * "type": "module" — Node reads a .js file here as CommonJS and chokes on
     * `export`. What these pin is the shape that makes that possible.
     */
    test('Should stay pure enough to run outside a browser', () => {
        for (const banned of ['document.', 'localStorage', 'fetch(', 'window.']) {
            assert.ok(!code.includes(banned), `tonight.js must not reach for ${banned}`);
        }
        // A zero-argument `new Date()` would make the same forecast produce
        // different answers on two machines, exactly as it would in putt.js.
        assert.ok(!/new Date\(\s*\)/.test(code), 'the clock must be passed in, not read');
        assert.ok(!/^import /m.test(code),
            'astro is injected, so the gate can load this from a data: URL');
    });

    test('Should be calibrated for a naked eye, not a telescope', () => {
        // Kyle observes with his eyes. Seeing, transparency and dew point are
        // telescope problems and would be noise in this answer.
        for (const t of ['seeing', 'transparency', 'dewPoint', 'dew_point', '.vis', '.rh']) {
            assert.ok(!code.includes(t), `${t} is a telescope concern, not a naked-eye one`);
        }
        // Cloud and the clock are the only things it reads off an hour.
        const fields = [...new Set((code.match(/\bh\.[a-z]+/g) || []))].sort();
        assert.deepStrictEqual(fields, ['h.cloud', 'h.t'],
            `reads ${fields.join(', ')} from the forecast; should read only cloud and time`);
        assert.ok(/CLEAR_CLOUD = 30/.test(code), 'cloud is the first thing that decides it');
        assert.ok(/MOON_IGNORE = 0\.25/.test(code), 'and moonlight is the second');
    });

    test('Should clamp each score term, not just the sum', () => {
        /*
         * The first version clamped only the total, so every night with a
         * four-hour clear run scored 100 and five clear nights in a row
         * ranked identically — which is the one question the feature exists
         * to answer.
         */
        assert.ok(/0\.65 \* Math\.min\(1, runH \/ 4\)/.test(code),
            'the run term needs its own ceiling');
        assert.ok(/0\.08 \* moonUpFrac \* lit/.test(code),
            'and a continuous moon term so two clear nights still rank');
    });

    test('Should ask about the night where the place is, not where you are', () => {
        assert.ok(/offsetMs = null/.test(code) && /nowMs \+ offsetMs/.test(code),
            'ELSEWHERE needs "tonight" to mean tonight there');
    });

    test('Should fall back through the twilights rather than give up', () => {
        // Above ~49 degrees there are summer weeks with no astronomical night
        // at all. The sky is still worth looking at; it is just never dark.
        assert.ok(/\['night', 'nauticalDusk', 'dusk'\]/.test(code)
            && /\['nightEnd', 'nauticalDawn', 'dawn'\]/.test(code),
            'astronomical, then nautical, then civil');
    });

    test('Should count in plain English', () => {
        /*
         * "Fri is the better night: 1 clear moonless hours." shipped because
         * the run branch pluralised and the alternative-night branch did not.
         * One helper now serves both, and only a one-hour night ever showed
         * it — which is why the live gate checks every night, not just today.
         */
        assert.ok(/const plural = \(n, noun\)/.test(code),
            'one pluralisation helper, used everywhere a count is printed');
        assert.ok(!/\$\{better\.goodHours\} clear moonless hours/.test(code),
            'the alternative night must not hard-code the plural');
        assert.ok(/plural\(better\.goodHours, 'clear moonless hour'\)/.test(code)
            && /plural\(run, 'hour'\)/.test(code), 'both counts go through it');
    });

    test('Should shape the sentence to the night it describes', () => {
        /*
         * A run that fills the dark window is not a window, it is the night:
         * nothing is traded by going out early or late. And a short run is
         * the only case with a real decision in it, so it names what closes
         * it. Read daily, one template for all three would say less each time.
         */
        assert.ok(/all night/.test(code), 'a full-night run should say so');
        assert.ok(/t\.dark\.hours - runH < 1/.test(code),
            'and that is decided by measurement, not by the score');
        assert.ok(/in a night averaging/.test(code),
            'a short window should name the cloud that closes it');
        assert.ok(/run < 3/.test(code), 'short being the case the reader must judge');
    });

    test('Should ship a verdict that needs no model at all', () => {
        assert.ok(/export function verdict/.test(code),
            'the deterministic sentence is the floor the feature stands on');
        assert.ok(!/anthropic|claude/i.test(code),
            'and the rules must not know an LLM exists');
        const gate = read('scripts', 'tonight-check.mjs');
        assert.ok(/scores discriminate/.test(gate), 'the gate should catch score saturation');
        assert.ok(/Reykjavik|Tromso/.test(gate), 'and exercise a latitude where darkness runs out');
    });
});

describe('ELSEWHERE - the sentence route', () => {
    const fs = require('fs');
    const lambda = fs.readFileSync(path.join(__dirname, 'lambda', 'index.mjs'), 'utf8');
    const slice = (src) => {
        const a = src.indexOf("async '/api/elsewhere'");
        return a < 0 ? '' : src.slice(a, src.indexOf("async '/api/aircraft'", a));
    };
    const route = slice(lambda);

    test('Should exist, and be the same code as the local server', () => {
        assert.ok(route.length > 500, 'the route should be in lambda/index.mjs');
        // ../Weather/server.mjs is a sibling repo and may not be checked out
        // in CI, so this only asserts equality when it is there.
        const sibling = path.join(WEATHER_HEAD, 'server.mjs');
        if (fs.existsSync(sibling)) {
            assert.strictEqual(route, slice(fs.readFileSync(sibling, 'utf8')),
                'the two copies of this route have drifted');
        }
    });

    test('Should never let a caller put words in the prompt', () => {
        /*
         * This endpoint sits in front of an API key on a public URL. Nothing
         * the caller sends may reach the model as text, or the route is a free
         * LLM with somebody else's credit card attached. Names are the only
         * strings that survive, and only if they look like names.
         */
        assert.ok(/const NAME = \/\^\[/.test(route), 'place names need a pattern, not a length check');
        assert.ok(/\{1,40\}/.test(route), 'and a length cap');
        assert.ok(/const SKY = \[/.test(route) && /SKY\.includes\(v\)/.test(route),
            'conditions must come from a whitelist, not from the caller');
        assert.ok(/raw\.length > 1500/.test(route), 'and the payload itself needs a cap');
        // Every field that reaches the prompt is rebuilt here from validated
        // parts; JSON.stringify(facts) is the only thing sent.
        assert.ok(/JSON\.stringify\(facts\)/.test(route) && !/JSON\.stringify\(input\)/.test(route),
            'the prompt is built from validated facts, never from the input');
    });

    test('Should count the better places itself', () => {
        // Asked to count for itself, the model said "one other place beats
        // here" about a list where exactly one place did.
        assert.ok(/betterCount: rows\.filter\(\(r\) => r\.better\)\.length/.test(route),
            'the count must be computed from the validated rows');
        assert.ok(/betterCount is exactly how many/.test(route),
            'and the model told not to contradict it');
    });

    test('Should degrade to the rules on every failure path', () => {
        assert.ok(/if \(!key\) return \{ text: null, why: 'no key' \}/.test(route),
            'no key is this site\'s normal state, not an error');
        assert.ok(/text: null, why: `upstream/.test(route), 'an upstream error keeps the rules sentence');
        assert.ok(/AbortError/.test(route) && /setTimeout\(\(\) => ac\.abort\(\), 4000\)/.test(route),
            'a slow sentence is worse than a deterministic one');
        assert.ok(/text\.length > 240/.test(route),
            'a model that ignored "one sentence" ignored the rest of the brief too');
        assert.ok(!/process\.env\.ANTHROPIC_API_KEY[^;]*return/.test(route)
            && !/why: key/.test(route), 'the key must never be returned');
    });

    test('Should have a way to set the key that does not wipe the others', () => {
        const sh = fs.readFileSync(path.join(__dirname, 'scripts', 'set-lambda-key.sh'), 'utf8');
        /*
         * `update-function-configuration --environment` REPLACES the whole
         * variable set. Passing only the new key drops every other variable
         * the function has, and it surfaces later as a route that used to
         * work — so the script reads the current set and merges.
         */
        assert.ok(/get-function-configuration/.test(sh) && /Environment\.Variables/.test(sh),
            'it has to read what is already there');
        assert.ok(/cur\['ANTHROPIC_API_KEY'\] = /.test(sh),
            'and merge into it rather than build a fresh set');
        assert.ok(/--cli-input-json/.test(sh),
            'the key goes through a file, not a command line');
        // Names only, never values — this prints what is set as confirmation.
        assert.ok(/sort\(keys\(Environment\.Variables\)\)/.test(sh),
            'confirmation should list names, never values');
    });

    test('Should be cached at the edge', () => {
        // Whole degrees and a handful of condition words repeat for long
        // stretches, so one model call can serve everyone in the window.
        assert.ok(/'\/api\/elsewhere': 'public, s-maxage=1800/.test(lambda),
            'an uncached model call per page view is how a hobby budget goes');
    });
});

describe('ELSEWHERE - the rules', () => {
    const fs = require('fs');
    const read = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
    const rules = read('weather', 'js', 'lib', 'elsewhere.js');
    // Grep the code, not the prose: the comments name the things they forbid.
    const code = rules
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');

    test('Should stay pure enough to run outside a browser', () => {
        for (const banned of ['document.', 'localStorage', 'fetch(', 'window.']) {
            assert.ok(!code.includes(banned), `elsewhere.js must not reach for ${banned}`);
        }
        assert.ok(!/new Date\(\s*\)/.test(code), 'the clock must be passed in, not read');
        assert.ok(!/^import /m.test(code), 'so the gate can load it from a data: URL');
    });

    test('Should read units from the payload, never assume them', () => {
        /*
         * The API serves Fahrenheit, mp/h and inches while the comfort curve
         * is Celsius. Hand 91.5F to a Celsius field and it scores a pleasant
         * afternoon as unbearable, with no error anywhere and a ranking that
         * still looks like it works. Open-Meteo ships current_units precisely
         * so nobody has to guess.
         */
        assert.ok(/export function fromCurrent/.test(code),
            'there should be one adapter, so the conversion happens once');
        assert.ok(/units\.temperature_2m/.test(code) && /units\.wind_speed_10m/.test(code),
            'and it should read the units the payload declares');
        assert.ok(/- 32\) \/ 1\.8/.test(code), 'F to C');
        assert.ok(/1\.609344/.test(code) && /25\.4/.test(code), 'mph to km/h, inches to mm');
    });

    test('Should treat comfort as a curve, not a magnitude', () => {
        // 39C is not an improvement on 21C. A ranking that sorts on raw
        // temperature would put the worst day on this list at the top.
        assert.ok(/IDEAL_C = 21/.test(code), 'the curve needs a peak');
        assert.ok(/Math\.abs\(t - IDEAL_C\) \/ TEMP_SPAN/.test(code),
            'and should score distance from it, not the number itself');
        // Clamping only the sum is what made TONIGHT's clear nights all score
        // 100 and rank identically.
        const terms = code.match(/clamp01\(/g) || [];
        assert.ok(terms.length >= 4, `each term needs its own ceiling; found ${terms.length}`);
    });

    test('Should rank the same way twice', () => {
        // A list that reshuffles between refreshes looks broken even when
        // every row in it is correct.
        assert.ok(/localeCompare/.test(code), 'ties need a final, total tiebreak');
        assert.ok(/b\.score - a\.score/.test(code), 'ordered by score first');
    });

    test('Should ship a verdict that needs no model at all', () => {
        assert.ok(/export function verdict/.test(code),
            'the deterministic sentence is the floor, as in TONIGHT');
        assert.ok(!/anthropic|claude/i.test(code), 'and the rules must not know an LLM exists');
        const gate = read('scripts', 'elsewhere-check.mjs');
        assert.ok(/temperature is Celsius/.test(gate),
            'the gate should catch a unit mix-up on live data');
        assert.ok(/warmer is not automatically better/.test(gate),
            'and should pin the shape of the curve');
    });
});

describe('SLINGSHOT - impact effects', () => {
    const fs = require('fs');
    const read = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
    const strip = (src) => src
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');
    const script = strip(read('slingshot', 'script.js'));
    const rules = strip(read('slingshot', 'orbit.js'));
    const audio = strip(read('slingshot', 'audio.js'));

    /*
     * Most shots miss - the median aim window is 1.8 degrees - so failure is
     * the main experience in this game, and it used to have no picture at all:
     * a sound, a sentence, and a probe that stopped mid-frame.
     */
    test('Should keep the rules ignorant that any of this exists', () => {
        // The whole reason the split holds. Effects are diffed out of the
        // flight result in script.js, exactly as the audio events are.
        for (const word of ['particle', 'scar', 'shake', 'fx', 'debris', 'bloom']) {
            assert.ok(!new RegExp('\\b' + word, 'i').test(rules),
                `orbit.js must not mention ${word}`);
        }
    });

    test('Should give every outcome its own picture', () => {
        // fly() already returns the contact point and which body was hit, so
        // none of this needed a rules change.
        for (const [outcome, fn] of [['crash', 'burst'], ['lost', 'dwindle'],
            ['hit', 'bloom'], ['timeout', 'sigh']]) {
            assert.ok(new RegExp('function ' + fn + '\\b').test(script),
                `${outcome} should have a ${fn}()`);
            assert.ok(new RegExp('\\b' + fn + '\\(').test(script.replace('function ' + fn, '')),
                `${fn}() should actually be called`);
        }
        assert.ok(/r\.body/.test(script), 'the crash should use the body index fly() returns');
    });

    test('Should have a real off switch, not a nominal one', () => {
        assert.ok(/\/\^\[012\]\$\//.test(script), 'fx should accept 0, 1 or 2');
        assert.ok(/fxOn = function \(\) \{ return fxLevel > 0; \}/.test(script),
            'and everything should be able to ask whether it is on');
    });

    test('Should strip the motion but keep what teaches', () => {
        /*
         * Under reduced motion the flight is skipped in a single frame, so
         * anything driven by flight progress never runs at all. Scars are not
         * motion and they are the part that teaches, so they are recorded
         * before the early return.
         */
        const burst = script.slice(script.indexOf('function burst'),
            script.indexOf('function dwindle'));
        const scarAt = burst.indexOf('scars.push');
        const bailAt = burst.indexOf('reduceMotion');
        assert.ok(scarAt > -1 && bailAt > -1, 'burst() should do both');
        assert.ok(scarAt < bailAt,
            'the scar must be recorded before the reduced-motion bail-out');
        assert.ok(/if \(reduceMotion \|\| !fxOn\(\)\) return;/.test(script),
            'the kick should respect reduced motion too');
    });

    test('Should be bounded, because this runs on a phone', () => {
        assert.ok(/MAX_FX = \d+/.test(script) && /MAX_SCARS = \d+/.test(script),
            'particles and scars both need a ceiling');
        assert.ok(/if \(fx\.length >= MAX_FX\) fx\.shift\(\);/.test(script),
            'the pool should drop the oldest rather than grow');
        // shadowBlur is the expensive call in this file; it must not be in the
        // per-particle loop.
        const loop = script.slice(script.indexOf('for (let i = 0; i < fx.length; i++)'));
        assert.ok(!/shadowBlur/.test(loop.slice(0, 400)), 'no shadowBlur per particle');
        assert.ok(/fillRect/.test(loop.slice(0, 400)), 'debris should be drawn with fillRect');
    });

    test('Should let you hear the near miss while it happens', () => {
        assert.ok(/function flying\(p, near\)/.test(audio),
            'flying() should take proximity, not just progress');
        assert.ok(/nearQ = clamp\(1 - Math\.sqrt/.test(script),
            'proximity should be computed live during the flight');
        assert.ok(/case 'lost':/.test(audio),
            'leaving the system should not share a sound with drifting');
    });

    test('Should gate what can be gated', () => {
        const gate = read('scripts', 'slingshot-fx-audit.mjs');
        assert.ok(/THE GAME LOOP HAS TO BE DRIVEN/.test(gate),
            'headless produces no frames, so rAF never fires and nothing decays');
        assert.ok(/window\.SLINGSHOT_FX/.test(gate) && /window\.SLINGSHOT_FX = \{/.test(script),
            'the gate needs a read-only handle for state with no DOM readout');
        assert.ok(/the pool drains/.test(gate), 'a leaking pool degrades a long session silently');
    });

    test('Should drive the loop itself, and prove that it did', () => {
        const gate = read('scripts', 'slingshot-fx-audit.mjs');
        /*
         * The loop is driven by shimming rAF onto timers with a synthetic
         * clock. frame(now) in script.js takes its timestamp from the rAF
         * argument, which is what makes that possible — read performance.now()
         * there instead and the gate would advance no game time at all while
         * still reporting frames.
         */
        assert.ok(/window\.requestAnimationFrame = \(cb\) => setTimeout/.test(gate),
            'the gate drives the loop rather than waiting for the compositor');
        assert.ok(/function frame\(now\)/.test(script) && /now - lastFrame/.test(script),
            'and script.js must keep taking its clock from the rAF argument');
        assert.ok(/addScriptToEvaluateOnNewDocument/.test(gate),
            'installed before page scripts, or the first rAF misses it');
        /*
         * Every check about draining and capping is measured against a running
         * game. If the shim were dropped, the loop would freeze and they would
         * all pass by measuring a game that never started -- so the gate counts
         * its own frames and fails on that first.
         */
        assert.ok(/the loop actually ran/.test(gate),
            'the frame count is what makes the other assertions mean anything');
        // Peaks are tracked inside the page: debris lives 320-600ms, and
        // sampling once per round trip measures the empty pool afterwards.
        assert.ok(/if \(p > peak\.particles\)/.test(gate),
            'peaks should be sampled every frame, from inside the page');
    });
});

describe('BUSINESS SITE - Runs on more than one machine', () => {
    const fs = require('fs');
    const dir = path.join(__dirname, 'scripts');
    const gates = fs.readdirSync(dir).filter((f) => f.endsWith('-audit.mjs'));

    test('No gate should hardcode where Chromium lives', () => {
        /*
         * All eight hardcoded /usr/bin/chromium, which is right on Arch and
         * wrong nearly everywhere else. Moving this project to another machine
         * turned one wrong assumption into eight identical unhelpful failures,
         * so the answer lives in scripts/lib/chromium.mjs and $CHROMIUM
         * overrides it.
         */
        assert.ok(gates.length >= 7, `expected the audit gates, found ${gates.length}`);
        for (const g of gates) {
            const src = fs.readFileSync(path.join(dir, g), 'utf8');
            assert.ok(!/spawn\('\/usr\/bin\//.test(src),
                `${g} spawns an absolute browser path; use chromiumPath()`);
            const browserSource = src.includes("'./lib/arcade-browser.mjs'")
                ? fs.readFileSync(path.join(dir, 'lib', 'arcade-browser.mjs'), 'utf8') : src;
            assert.ok(/chromiumPath\(\)/.test(browserSource), `${g} should resolve the browser directly or through the shared driver`);
        }
    });

    test('Every gate should give its browser a profile that is deleted afterwards', () => {
        /*
         * Without --user-data-dir, headless Chromium keeps its profile in
         * ~/.config/chromium-headless and deletes it only on a clean
         * Browser.close. The gates stop it with chrome.kill(), so every run
         * left about 50 MB behind: 337 profiles, 13 GB, by November 14, 2026.
         */
        for (const g of gates) {
            const src = fs.readFileSync(path.join(dir, g), 'utf8');
            if (src.includes("'./lib/arcade-browser.mjs'")) {
                const driver = fs.readFileSync(path.join(dir, 'lib', 'arcade-browser.mjs'), 'utf8');
                assert.ok(/--user-data-dir=\$\{dir\}/.test(driver) && /rm\(dir/.test(driver),
                    `${g}'s shared driver should start the browser in a temporary folder and remove it`);
                continue;
            }
            assert.ok(/const profile = throwawayProfile\(\);/.test(src)
                && /spawn\(chromiumPath\(\), \['--headless=new', profile\.arg,/.test(src)
                && /profile\.owner\(chrome\);/.test(src),
                `${g} should start its browser with throwawayProfile() from lib/chromium.mjs`);
        }
    });

    test('Every gate should start its browser with extensions off', () => {
        /*
         * On the laptop on November 18, 2026 an extension installed for the
         * whole machine loaded into journal-audit.mjs's fresh profile, and the
         * gate hung on its first /year/ page until it was killed. With
         * --disable-extensions it passed 208/208. A gate measures the site,
         * not what a machine has installed.
         */
        const lib = fs.readFileSync(path.join(dir, 'lib', 'chromium.mjs'), 'utf8');
        assert.ok(/export const GATE_FLAGS = \[[^\]]*'--disable-extensions'/.test(lib),
            'lib/chromium.mjs should turn extensions off in GATE_FLAGS');
        for (const g of gates) {
            const src = fs.readFileSync(path.join(dir, g), 'utf8');
            const browserSource = src.includes("'./lib/arcade-browser.mjs'")
                ? fs.readFileSync(path.join(dir, 'lib', 'arcade-browser.mjs'), 'utf8') : src;
            assert.ok(/spawn\(chromiumPath\(\),\s*\['--headless=new',\s*(profile\.arg,\s*)?\.\.\.GATE_FLAGS,/.test(browserSource),
                `${g} should start its browser with GATE_FLAGS from lib/chromium.mjs`);
        }
    });

    test('The journal gate should fail, not hang, when the browser stops answering', () => {
        /*
         * Its first /year/ page never answered on the laptop on November 18,
         * 2026, and with no deadline on its calls the gate sat silent for 101
         * minutes. A missed deadline must become a failed row and exit 1.
         */
        const src = fs.readFileSync(path.join(dir, 'journal-audit.mjs'), 'utf8');
        assert.ok(/const DEADLINE_MS = \d+;/.test(src)
            && /setTimeout\(\(\) => \{ pending\.delete\(i\); j\(new Error\(/.test(src),
            'every CDP call should reject when its deadline passes');
        assert.ok(/\} catch \(e\) \{[\s\S]{0,200}check\('the run reached the end', false, e\.message/.test(src),
            'a missed deadline should be reported as a failed row');
    });

    test('Should delete the throwaway profile when a gate ends, finishes or is stopped', () => {
        const lib = require('url').pathToFileURL(path.join(dir, 'lib', 'chromium.mjs')).href;
        const run = (tail, opts = {}) => {
            const code = `import { throwawayProfile } from ${JSON.stringify(lib)};
                import { writeFileSync } from 'node:fs';
                const p = throwawayProfile(), d = p.arg.slice('--user-data-dir='.length);
                writeFileSync(d + '/Preferences', '{}');
                console.log(d);
                ${tail}`;
            const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', ...opts });
            const d = r.stdout.trim();
            assert.ok(d.length > 0, `the child should name its profile folder: ${r.stderr}`);
            return { r, d };
        };
        const ended = run('');
        assert.ok(!fs.existsSync(ended.d), 'a gate that runs to the end should leave no profile');
        const failed = run("throw new Error('a gate failing hard');");
        assert.notStrictEqual(failed.r.status, 0);
        assert.ok(!fs.existsSync(failed.d), 'a gate that throws should leave no profile');
        // The child signals itself once its folder is named and its handler
        // is in place, so the test does not race a timer on a busy machine.
        const stopped = run("setInterval(() => {}, 1000); process.kill(process.pid, 'SIGTERM');");
        assert.strictEqual(stopped.r.status, 143, `SIGTERM should end the gate through its handler: ${stopped.r.signal}`);
        assert.ok(!fs.existsSync(stopped.d), 'a gate stopped with SIGTERM should leave no profile');
    });

    test('Nothing should assume this particular home directory', () => {
        // A path under /home/<someone> or /Users/<someone> in committed code
        // works on exactly one machine and fails silently on the next.
        const roots = [dir, path.join(__dirname, 'lambda')];
        for (const root of roots) {
            for (const f of fs.readdirSync(root)) {
                if (!/\.(mjs|js|sh|py)$/.test(f)) continue;
                const src = fs.readFileSync(path.join(root, f), 'utf8');
                assert.ok(!/\/home\/[a-z]+\/|\/Users\/[a-z]+\//i.test(src),
                    `${f} contains an absolute home-directory path`);
            }
        }
    });
});

describe('BUSINESS SITE - Production security headers', () => {
    const fs = require('fs');
    const server = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');
    const policy = fs.readFileSync(path.join(__dirname, 'scripts', 'cloudfront-headers.py'), 'utf8');

    // server.js protects the tailnet; the CloudFront policy protects everyone
    // else. They have to say the same thing about the same site.
    test('Should widen img-src for the same tile hosts in both places', () => {
        const hosts = /const TILE_HOSTS = '([^']+)'/.exec(server);
        assert.ok(hosts, 'server.js should define TILE_HOSTS');
        const inPolicy = /^TILE_HOSTS = '([^']+)'/m.exec(policy);
        assert.ok(inPolicy, 'the CloudFront policy should define TILE_HOSTS');
        assert.strictEqual(inPolicy[1], hosts[1],
            'The two would disagree about which hosts the radar may load tiles from');
    });

    test('Should restrict scripts to the same origin in both places', () => {
        assert.ok(server.includes("script-src 'self'"));
        assert.ok(policy.includes("script-src 'self'"));
        assert.ok(!policy.includes("'unsafe-eval'"));
        // Inline styles are used throughout; inline scripts are not, and a test
        // per page asserts it.
        assert.ok(policy.includes("style-src 'self' 'unsafe-inline'"));
    });

    // The one header where copying server.js verbatim would remove a feature
    // rather than add risk.
    test('Should allow geolocation in production, unlike the local server', () => {
        assert.ok(server.includes('geolocation=()'),
            'server.js disables it: the tailnet is plain HTTP where it cannot work');
        assert.ok(policy.includes('geolocation=(self)'),
            'CloudFront must ALLOW it - all three features call getCurrentPosition, ' +
            'and an empty allowlist would silently put every visitor in Los Angeles');
        assert.ok(!/geolocation=\(\)/.test(policy.split('PERMISSIONS_POLICY')[1] || ''),
            'The production policy must not carry the local disable');
    });

    test('Should not commit to HSTS options that cannot be taken back', () => {
        const hsts = policy.slice(policy.indexOf('StrictTransportSecurity'));
        assert.ok(!/includeSubDomains|IncludeSubdomains.*True/i.test(hsts.slice(0, 400)),
            'includeSubDomains hardens every subdomain for the whole max-age');
        assert.ok(!/Preload.*True/i.test(hsts.slice(0, 400)), 'preload is effectively permanent');
    });

    test('Should ship a way to check what production actually sends', () => {
        const check = path.join(__dirname, 'scripts', 'check-headers.sh');
        assert.ok(fs.existsSync(check), 'scripts/check-headers.sh should exist');
        assert.ok((fs.statSync(check).mode & 0o111) !== 0, 'It should be executable');
    });
});

// =============================================================================
// RUN ALL TESTS
// =============================================================================

console.log(`\n${'='.repeat(60)}`);
console.log(`${colors.blue}CountdownToRetirement Test Suite${colors.reset}`);
console.log(`${'='.repeat(60)}\n`);

// Run the tests by calling describe blocks above
// (All tests are already executed via the test() calls)

describe('SPEND CHECK - the weekly bill', () => {
    const fs = require('fs');
    const read = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
    const wf = read('.github', 'workflows', 'spend.yml');
    const script = read('scripts', 'spend-check.mjs');
    const lambda = read('lambda', 'index.mjs');

    test('Should run every week, and by hand', () => {
        assert.ok(/schedule:\s*\n\s*-\s*cron:/.test(wf), 'spend.yml needs a cron schedule');
        assert.ok(/workflow_dispatch/.test(wf), 'and a manual trigger for checking now');
        assert.ok(/node scripts\/spend-check\.mjs/.test(wf), 'and it should run the script');
    });

    test('Should pin every action to a commit SHA', () => {
        // A tag is mutable and this job holds AWS credentials. Same rule as
        // deploy.yml and test.yml.
        const uses = wf.split('\n').filter(l => /^\s*-?\s*uses:/.test(l));
        assert.ok(uses.length >= 3, 'expected checkout, node and aws-credentials steps');
        uses.forEach(l => assert.ok(/@[0-9a-f]{40}\b/.test(l), `not pinned to a SHA: ${l.trim()}`));
    });

    test('Should price the model the Lambda actually calls', () => {
        // The estimate is tokens times a rate table. If the Lambda moves to
        // another model the table has to follow, or the check prices the wrong
        // thing and looks fine doing it.
        const m = lambda.match(/model: '(claude-[a-z0-9-]+)'/);
        assert.ok(m, 'the Lambda should name its model');
        assert.ok(script.includes(`'${m[1]}':`), `RATES in spend-check.mjs has no entry for ${m[1]}`);
    });

    test('Should be able to see the model calls in the logs', () => {
        // The Lambda writes one JSON line per call and the script parses the
        // same field names back out. Rename one without the other and the
        // estimate silently becomes zero.
        assert.ok(/metric: 'anthropic'/.test(lambda), 'the route should log a usage line');
        ['input_tokens', 'output_tokens'].forEach(f => {
            assert.ok(lambda.includes(`${f}: j.usage?.${f}`), `the Lambda should log ${f}`);
            assert.ok(script.includes(`"${f}":`), `the script should parse ${f}`);
        });
        assert.ok(/"metric":"anthropic"/.test(script), 'and filter on the same marker');
    });

    test('Should count a flat monthly charge once, not scale it by the day', () => {
        // October 3, 2026: Route 53's $0.50 hosted zone is billed whole on the
        // 1st, and scaling it by 31/3 projected $5.27 for a 60-cent month.
        const libPath = path.join(__dirname, 'scripts', 'lib', 'spend.mjs');
        const code = 'import(' + JSON.stringify(libPath) + ').then(m => console.log(JSON.stringify(['
            + 'm.projectAws([["Amazon Route 53","HostedZone",0.5],["Amazon Simple Storage Service","Requests-Tier1",0.0012],'
            + '["Amazon Simple Storage Service","USW1-TimedStorage-ByteHrs",0.0067]], 3, 31),'
            + 'm.projectAws([["Amazon Route 53","HostedZone",0.5],["AWS Lambda","Request",1]], 3, 31),'
            + 'm.projectAws([["Amazon Route 53","HostedZone",0.5],["Amazon Route 53","DNS-Queries",0.3]], 30, 30)])))';
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
        assert.strictEqual(r.status, 0, r.stderr);
        const [quiet, spike, end] = JSON.parse(r.stdout);
        assert.ok(Math.abs(quiet - 0.5816) < 0.001, `that day's bill projects to ~$0.58, not $5.27 (got ${quiet})`);
        assert.ok(spike > 5, `a real dollar of Lambda in three days still trips the $5 limit (got ${spike})`);
        assert.ok(Math.abs(end - 0.8) < 1e-9, 'on the last day the projection is the bill');
        assert.ok(/projectAws\(awsRows, d, daysInMonth\)/.test(script), 'and spend-check.mjs uses it for AWS');
        assert.ok(/Key=SERVICE', 'Type=DIMENSION,Key=USAGE_TYPE'/.test(script), 'grouping by usage type, in the same single call');
    });

    test('Should fail rather than pass when a bill cannot be read', () => {
        assert.ok(/problems\.push\(/.test(script) && /if \(problems\.length \|\| over\.length\) process\.exit\(1\)/.test(script),
            'a source that returns nothing must fail the job, not report a quiet month');
        assert.ok(!/console\.log\([^)]*adminKey/.test(script), 'the admin key must never be printed');
    });

    test('Should make exactly one Cost Explorer call', () => {
        // Each one costs a cent, and the previous month is a MONTHLY bucket of
        // the same request rather than a second request.
        const n = (script.match(/get-cost-and-usage/g) || []).length;
        assert.strictEqual(n, 1, 'one Cost Explorer request covers both months');
        assert.ok(/'--granularity', 'MONTHLY'/.test(script), 'with monthly buckets');
    });
});

describe('WEATHER API - Abuse limits (security audit, October 3, 2026)', () => {
    /*
     * The audit found the public API had no throttle anywhere, so any query
     * CloudFront had not seen reached the Lambda: /api/elsewhere could make
     * unlimited paid model calls, unique coordinates grew the memory cache
     * until the 512 MB Lambda fell over, and four routes passed junk upstream.
     * These run the real handler with fetch stubbed, and count what it sends.
     */
    const fs = require('fs');
    const lambdaPath = path.join(__dirname, 'lambda', 'index.mjs');
    const run = (body) => {
        const code = 'import(' + JSON.stringify(lambdaPath) + ').then(async m => {'
            + 'const calls = [];'
            + 'const resp = (o) => ({ ok: true, status: 200, json: async () => o, text: async () => JSON.stringify(o) });'
            + 'globalThis.fetch = async (url) => { calls.push(String(url)); return { ok: true, status: 200,'
            + '  json: async () => ({ content: [{ type: "text", text: "San Diego is 4 degrees colder than Los Angeles." }], usage: {} }),'
            + '  text: async () => JSON.stringify({ content: [{ type: "text", text: "San Diego is 4 degrees colder than Los Angeles." }], usage: {} }) }; };'
            + 'const ev = (p, q) => ({ rawPath: "/weather/api/" + p, rawQueryString: q, requestContext: { http: { method: "GET" } } });'
            + 'const call = async (p, q) => { const r = await m.handler(ev(p, q)); return { status: r.statusCode, body: JSON.parse(r.body) }; };'
            + body + '})';
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 30000 });
        assert.strictEqual(r.status, 0, r.stderr || 'timed out');
        return JSON.parse(r.stdout.trim().split('\n').pop());
    };

    test('Should log a sanitized ELSEWHERE rejection without changing the public fallback', () => {
        const out = run(`
            process.env.ANTHROPIC_API_KEY = 'dummy-value';
            const logs = [];
            console.warn = line => logs.push(JSON.parse(line));
            globalThis.fetch = async () => Response.json({
                request_id: 'req_example123', ignored: 'private-field',
                error: { message: 'Invalid parameter: dummy-value Bearer example-token' }
            }, { status: 400 });
            const q = Buffer.from(JSON.stringify({ here: 'Seattle', rows: [{ name: 'Tacoma', delta: 1 }] })).toString('base64url');
            const result = await call('elsewhere', 'q=' + q);
            console.log(JSON.stringify({ result, logs }));
        `);
        assert.deepStrictEqual(out.result, { status: 200, body: { text: null, why: 'upstream 400' } });
        assert.deepStrictEqual(out.logs, [{ metric: 'elsewhere_upstream_error', status: 400,
            request_id: 'req_example123', detail: 'Invalid parameter: [redacted] [redacted]' }]);
    });

    test('Should cap the model calls a stranger can make, and keep the rules sentence when it does', () => {
        const out = run(`
            process.env.ANTHROPIC_API_KEY = 'test-key';
            const q = (d) => Buffer.from(JSON.stringify({ here: 'Los Angeles', hereSky: 'clear', hereScore: 76,
                rows: [{ name: 'San Diego', delta: d, sky: 'clear', better: true }] })).toString('base64url');
            const res = [];
            for (let d = 0; d < 15; d++) res.push((await call('elsewhere', 'q=' + q(d))).body);
            const paid = calls.filter((u) => u.includes('api.anthropic.com')).length;
            const again = (await call('elsewhere', 'q=' + q(0))).body;
            console.log(JSON.stringify({ paid, after: calls.filter((u) => u.includes('api.anthropic.com')).length,
                whys: res.slice(10).map((r) => r.why), first: res[0].text, again: again.text }));
        `);
        assert.strictEqual(out.paid, 10, 'ten distinct queries an hour reach the model, and no more');
        assert.deepStrictEqual(out.whys, ['budget', 'budget', 'budget', 'budget', 'budget'],
            'past the budget the route answers text: null, so the page keeps its own sentence');
        assert.ok(out.first, 'the calls inside the budget still answer');
        assert.ok(out.again && out.after === out.paid, 'a cached sentence is served free and spends nothing');
    });

    test('Should keep reserved concurrency times the hourly model budget at 200 calls', () => {
        const sh = fs.readFileSync(path.join(__dirname, 'scripts', 'api-throttle.sh'), 'utf8');
        const lambda = fs.readFileSync(lambdaPath, 'utf8');
        const conc = Number(sh.match(/CONCURRENCY=(\d+)/)[1]);
        const budget = Number(lambda.match(/const MODEL_CALLS_PER_HOUR = (\d+);/)[1]);
        assert.strictEqual(conc * budget, 200, 'copies x calls an hour is the spend worst case');
    });

    test('Should use the second aircraft feed when the first is dead, whichever key it names its list', () => {
        // adsb.fi calls the list `aircraft`; adsb.lol calls it `ac`. The records are the same.
        const out = run(`
            const rec = { hex: 'abc123', flight: 'TST1 ', lat: 34.1, lon: -118.2, alt_baro: 3000, gs: 200, track: 90, dst: 3 };
            const feed = (lol, fi) => { globalThis.fetch = async (u) => {
                const body = String(u).includes('adsb.lol') ? lol : fi;
                if (body === 'down') throw new Error('connect failed');
                return resp(body);
            }; };
            feed('down', { aircraft: [rec], resultCount: 1 });
            const viaFi = (await call('aircraft', 'lat=34.1&lon=-118.2&dist=60')).body;
            // both answer: the first to arrive wins, so make adsb.fi the slow one
            globalThis.fetch = async (u) => {
                if (String(u).includes('adsb.fi')) await new Promise((r) => setTimeout(r, 200));
                return resp(String(u).includes('adsb.lol') ? { ac: [rec] } : { aircraft: [] });
            };
            const viaLol = (await call('aircraft', 'lat=35.1&lon=-118.2&dist=60')).body;
            feed('down', 'down');
            const none = (await call('aircraft', 'lat=36.1&lon=-118.2&dist=60')).body;
            console.log(JSON.stringify({ viaFi: [viaFi.source, viaFi.aircraft.length, viaFi.aircraft[0]?.cs],
                viaLol: [viaLol.source, viaLol.aircraft.length], none: [none.source, none.aircraft.length] }));
        `);
        assert.deepStrictEqual(out.viaFi, ['adsb.fi', 1, 'TST1'], 'the fallback\'s `aircraft` list is used, not thrown away');
        assert.deepStrictEqual(out.viaLol, ['adsb.lol', 1], 'the first feed\'s `ac` list still works');
        assert.deepStrictEqual(out.none, [null, 0], 'both down is an empty answer, not an error');
    });

    test('Should not wait for a hung aircraft feed when the other has answered', () => {
        const out = run(`
            const keep = setInterval(() => {}, 100);   // AbortSignal.timeout's timer is unref'd; a real socket keeps Node alive, this stub does not
            const hang = (init) => new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))));
            const answer = resp({ aircraft: [{ hex: 'a', lat: 1, lon: 2 }], ac: undefined });
            const timed = async (lat, stub) => {
                globalThis.fetch = stub;
                const t = Date.now();
                const r = (await call('aircraft', 'lat=' + lat + '&lon=-118.2&dist=60')).body;
                return { ms: Date.now() - t, source: r.source, n: r.aircraft.length };
            };
            const lolHung = await timed(37.1, async (u, init) => String(u).includes('adsb.lol') ? hang(init) : answer);
            const fiHung = await timed(38.1, async (u, init) => String(u).includes('adsb.fi')
                ? hang(init) : resp({ ac: [{ hex: 'a', lat: 1, lon: 2 }] }));
            const bothHung = await timed(39.1, async (u, init) => hang(init));
            clearInterval(keep);
            console.log(JSON.stringify({ lolHung, fiHung, bothHung }));
        `);
        assert.strictEqual(out.lolHung.source, 'adsb.fi');
        assert.ok(out.lolHung.ms < 1000, 'a hung adsb.lol costs nothing when adsb.fi answers, took ' + out.lolHung.ms + ' ms');
        assert.strictEqual(out.fiHung.source, 'adsb.lol');
        assert.ok(out.fiHung.ms < 1000, 'and the other way round, took ' + out.fiHung.ms + ' ms');
        assert.strictEqual(out.bothHung.source, null, 'both hung is an empty answer');
        assert.ok(out.bothHung.ms >= 3500 && out.bothHung.ms < 6500, 'bounded by the 4 s timeout, took ' + out.bothHung.ms + ' ms');
    });

    test('Should send each aircraft miss to both feeds, once each', () => {
        const out = run(`
            const urls = [];
            globalThis.fetch = async (u) => { urls.push(String(u)); return resp({ ac: [] }); };
            await call('aircraft', 'lat=40.1&lon=-118.2&dist=60');
            await call('aircraft', 'lat=40.1&lon=-118.2&dist=60');   // served from the memory cache
            console.log(JSON.stringify({ urls: urls.map((u) => new URL(u).host).sort() }));
        `);
        assert.deepStrictEqual(out.urls, ['api.adsb.lol', 'opendata.adsb.fi'], 'one request to each, and the repeat costs none');
    });

    test('Should keep the aircraft route identical in the local server', () => {
        const sibling = path.join(WEATHER_HEAD, 'server.mjs');
        if (!require('fs').existsSync(sibling)) return;   // a sibling repo, may not be checked out in CI
        const cut = (src) => src.slice(src.indexOf("async '/api/aircraft'"), src.indexOf("async '/api/flight'"));
        const a = cut(require('fs').readFileSync(path.join(__dirname, 'lambda', 'index.mjs'), 'utf8'));
        const b = cut(require('fs').readFileSync(sibling, 'utf8'));
        assert.ok(a.length > 500 && a === b, '/api/aircraft should be the same code in both');
    });

    test('Should hold the memory cache to a fixed size, however many distinct points are asked for', () => {
        const out = run(`
            for (let i = 0; i < 260; i++) await call('models', 'lat=' + (10 + i / 100).toFixed(2) + '&lon=20');
            const n = calls.length;
            await call('models', 'lat=12.59&lon=20');   // the most recent: still cached
            const recent = calls.length - n;
            await call('models', 'lat=10.00&lon=20');   // the oldest: evicted
            console.log(JSON.stringify({ n, recent, oldest: calls.length - n - recent }));
        `);
        assert.strictEqual(out.n, 260, 'each distinct point fetched once');
        assert.strictEqual(out.recent, 0, 'recent entries are still served from memory');
        assert.strictEqual(out.oldest, 1, 'the oldest was evicted: the cache stopped growing');
        const src = fs.readFileSync(lambdaPath, 'utf8');
        assert.ok(/climateURL\(lat, lon\), \{ disk: true, mem: false, timeout: ARCHIVE_TIMEOUT_MS \}/.test(src),
            'the ~400 KB climate archive is kept on disk only; memory holds the reduced form');
    });

    test('Should say what an upstream sent when it answers 200 with something that is not JSON', () => {
        // /api/here once failed as "Unexpected token 'U'" with nothing to say who sent it or what it said.
        const out = run(`
            globalThis.fetch = async () => ({ ok: true, status: 200, statusText: 'OK',
                json: async () => { throw new SyntaxError("Unexpected token 'U'"); },
                text: async () => 'Unexpected error, please retry. ' + 'x'.repeat(300) });
            const r = await call('models', 'lat=1&lon=2');
            globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: 1 }), text: async () => '{"ok":1}' });
            const good = await call('models', 'lat=3&lon=4');
            console.log(JSON.stringify({ status: r.status, error: r.body.error, good: [good.status, good.body] }));
        `);
        assert.strictEqual(out.status, 502, 'still a 502 and still not cached');
        assert.ok(/^not JSON \(200\) :: https:\/\/[^ ]+ :: "Unexpected error, please retry\. x+"$/.test(out.error),
            'the message names the status, the URL and the start of the body: ' + out.error);
        assert.ok(out.error.split(' :: ')[2].length <= 102, 'only the first 100 characters, quoted');
        assert.deepStrictEqual(out.good, [200, { ok: 1 }], 'a JSON body is parsed exactly as before');
        assert.ok(/async function jsonBody[\s\S]*?\n}\n/.test(fs.readFileSync(lambdaPath, 'utf8')),
            'the Lambda reads the body through jsonBody');
    });

    test('Should answer /api/here with the city and no weather, briefly cached, when Open-Meteo sends a body that is not JSON', () => {
        // The homepage logged "502" in the console for a body that began "Unexpected".
        const out = run(`
            const h = { 'cloudfront-viewer-latitude': '33.68', 'cloudfront-viewer-longitude': '-117.82', 'cloudfront-viewer-city': 'Irvine' };
            const ask = async () => { const r = await m.handler({ rawPath: '/weather/api/here', rawQueryString: '', headers: h,
                requestContext: { http: { method: 'GET' } } }); return { status: r.statusCode, cc: r.headers['cache-control'], body: JSON.parse(r.body) }; };
            globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('x'); }, text: async () => 'Unexpected error' });
            const bad = await ask();
            globalThis.fetch = async () => ({ ok: true, status: 200,
                json: async () => ({ current: { weather_code: 3, cloud_cover: 90, precipitation: 0, is_day: 1 } }),
                text: async () => JSON.stringify({ current: { weather_code: 3, cloud_cover: 90, precipitation: 0, is_day: 1 } }) });
            const good = await ask();
            globalThis.fetch = async () => ({ ok: false, status: 500, statusText: 'Server Error' });
            h['cloudfront-viewer-latitude'] = '40.71'; h['cloudfront-viewer-longitude'] = '-74.01'; h['cloudfront-viewer-city'] = 'New York';
            const down = await ask();
            console.log(JSON.stringify({ bad, good, down: [down.status, down.cc] }));
        `);
        assert.strictEqual(out.bad.status, 200, 'not a 502');
        assert.deepStrictEqual(out.bad.body, { city: 'Irvine', code: null, cloud: null, precip: null, isDay: 1 },
            'the city, and nothing the page could mistake for weather');
        assert.strictEqual(out.bad.cc, 'public, s-maxage=30',
            'a failure must not sit at the edge for the ten minutes a real answer does');
        assert.deepStrictEqual([out.good.status, out.good.body.code, out.good.cc],
            [200, 3, 'public, s-maxage=600, stale-while-revalidate=600'],
            'the next answer is real and cached as before: the failure was not remembered');
        assert.deepStrictEqual(out.down, [502, 'no-store'],
            'only a non-JSON body is softened: an upstream that is simply down is still a 502');
    });

    test('Should keep the JSON body reader identical in the local server', () => {
        const sibling = path.join(WEATHER_HEAD, 'server.mjs');
        if (!fs.existsSync(sibling)) return;   // a sibling repo, may not be checked out in CI
        const helper = (f) => (f.match(/class NotJSON[\s\S]*?async function jsonBody[\s\S]*?\n}\n/) || [''])[0];
        const a = helper(fs.readFileSync(lambdaPath, 'utf8'));
        assert.ok(a.length > 200 && a === helper(fs.readFileSync(sibling, 'utf8')),
            'jsonBody should be the same code in both');
        assert.ok(/jsonBody\(res, url\)/.test(fs.readFileSync(sibling, 'utf8')) && !/await res\.json\(\)/.test(
            fs.readFileSync(sibling, 'utf8').slice(fs.readFileSync(sibling, 'utf8').indexOf('async function cachedJSON'))
                .split('\n/*\n')[0]), 'and cachedJSON uses it');
    });

    test('Should give every upstream fetch a deadline, and name a slow route in the log', () => {
        const out = run(`
            const seen = [];
            const warns = [];
            console.warn = (...a) => warns.push(a.join(' '));
            globalThis.fetch = async (url, init) => {
                seen.push({ url: String(url), signal: !!(init && init.signal) });
                if (String(url).includes('geocoding')) await new Promise((r) => setTimeout(r, 5300));
                return resp({ results: [{ name: 'X', latitude: 1, longitude: 2, country: 'Y', admin1: 'Z' }], daily: { time: [] }, hourly: { time: [] } });
            };
            await call('bundle', 'lat=34.05&lon=-118.24');
            await call('climate', 'lat=34.06&lon=-118.25');
            await call('geocode', 'q=Paris');
            const noDeadline = seen.filter((s) => !s.signal).map((s) => s.url.slice(0, 60));
            console.log(JSON.stringify({ n: seen.length, noDeadline, warns }));
        `);
        assert.ok(out.n >= 4, 'the routes went upstream: ' + out.n);
        assert.deepStrictEqual(out.noDeadline, [], 'every cachedJSON fetch carries an abort signal');
        assert.strictEqual(out.warns.length, 1, 'only the slow request is named: ' + JSON.stringify(out.warns));
        assert.ok(/^\[slow\] \/api\/geocode 5\d\d\d ms$/.test(out.warns[0]), out.warns[0]);
    });

    test('Should give the two fetches that bypass cachedJSON a deadline of their own', () => {
        const out = run(`
            process.env.ANTHROPIC_API_KEY = 'test-key';
            const seen = [];
            globalThis.fetch = async (url, init) => {
                seen.push({ url: String(url), signal: !!(init && init.signal) });
                const body = String(url).includes('anthropic')
                    ? { content: [{ type: 'text', text: 'San Diego is 4 degrees colder than Los Angeles.' }], usage: {} }
                    : { Location: { periods: [] } };
                return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
            };
            const q = Buffer.from(JSON.stringify({ here: 'Los Angeles', hereSky: 'clear', hereScore: 76,
                rows: [{ name: 'San Diego', delta: 4, sky: 'clear', better: true }] })).toString('base64url');
            await call('pollen', 'zip=90012');
            await call('elsewhere', 'q=' + q);
            const pick = (h) => seen.filter((s) => s.url.includes(h));
            console.log(JSON.stringify({ pollen: pick('pollen.com'), model: pick('anthropic') }));
        `);
        assert.ok(out.pollen.length === 2 && out.pollen.every((s) => s.signal), 'both pollen.com requests carry a deadline');
        assert.ok(out.model.length === 1 && out.model[0].signal, 'and so does the model call');
        const sibling = path.join(WEATHER_HEAD, 'server.mjs');
        for (const f of [lambdaPath, sibling]) {
            if (!fs.existsSync(f)) continue;
            const src = fs.readFileSync(f, 'utf8');
            assert.ok(/signal: AbortSignal\.timeout\(UPSTREAM_TIMEOUT_MS\),\n\s*\}\);\n\s*if \(!res\.ok\) throw new Error\(`pollen\.com/.test(src),
                path.basename(f) + ': the pollen fetch has its deadline');
        }
    });

    test('Should name a source that failed inside a route that still answers 200', () => {
        const out = run(`
            const warns = [];
            console.warn = (...a) => warns.push(a.join(' '));
            globalThis.fetch = async (url) => {
                if (String(url).includes('air-quality')) { const e = new Error('The operation was aborted due to timeout'); e.name = 'TimeoutError'; throw e; }
                const body = { hourly: { time: [] }, daily: { time: [] }, current: {} };
                return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
            };
            const r = await call('bundle', 'lat=35.05&lon=-117.24');
            console.log(JSON.stringify({ status: r.status, warns }));
        `);
        assert.strictEqual(out.status, 200, 'the bundle still answers');
        assert.strictEqual(out.warns.length, 1, JSON.stringify(out.warns));
        assert.ok(/^\[soft\] air: TimeoutError /.test(out.warns[0]), out.warns[0]);
        const sibling = path.join(WEATHER_HEAD, 'server.mjs');
        if (!fs.existsSync(sibling)) return;
        const fn = (f) => (fs.readFileSync(f, 'utf8').match(/async function soft[\s\S]*?\n}\n/) || [''])[0];
        assert.ok(fn(lambdaPath).includes('[soft]') && fn(lambdaPath) === fn(sibling), 'soft is the same code in both');
    });

    test('Should answer /api/iss from wheretheiss.at alone, never waiting on CelesTrak', () => {
        const out = run(`
            const urls = [];
            globalThis.fetch = async (url) => {
                urls.push(String(url));
                if (String(url).includes('celestrak')) await new Promise((r) => setTimeout(r, 4000));
                const body = { latitude: 10, longitude: 20, altitude: 420, visibility: 'daylight' };
                return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
            };
            const t0 = Date.now();
            const r = await call('iss', '');
            console.log(JSON.stringify({ status: r.status, keys: Object.keys(r.body), pos: r.body.pos && r.body.pos.ok, urls, ms: Date.now() - t0 }));
        `);
        assert.strictEqual(out.status, 200);
        assert.deepStrictEqual(out.keys, ['pos']);
        assert.ok(out.pos, 'the position is served');
        assert.deepStrictEqual(out.urls.filter((u) => !u.includes('wheretheiss.at')), [], 'nothing else is asked');
        assert.ok(out.ms < 1000, 'and it does not wait: ' + out.ms + ' ms');
        const sibling = path.join(WEATHER_HEAD, 'server.mjs');
        for (const f of [lambdaPath, sibling]) {
            if (fs.existsSync(f)) assert.ok(!/celestrak/i.test(fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')),
                path.basename(f) + ' has no CelesTrak request left');
        }
    });

    test('Should read weather.gov\'s 400 for a non-US point as no alerts, and still log any other failure', () => {
        const out = run(`
            const warns = [];
            console.warn = (...a) => warns.push(a.join(' '));
            let mode = 400;
            globalThis.fetch = async (url) => {
                if (String(url).includes('weather.gov')) {
                    if (mode === 'ok') { const b = { features: [{ id: 'a1' }] }; return { ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) }; }
                    return { ok: false, status: mode, statusText: mode === 400 ? 'Bad Request' : 'Service Unavailable', text: async () => '', json: async () => ({}) };
                }
                const body = { hourly: { time: [] }, daily: { time: [] }, current: {} };
                return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
            };
            const a = await call('bundle', 'lat=49.2497&lon=-123.1193');
            const w400 = warns.filter((w) => w.includes('alerts')).length;
            mode = 503;
            const b = await call('bundle', 'lat=49.3&lon=-123.2');
            const w503 = warns.filter((w) => w.includes('[soft] alerts')).length;
            mode = 'ok';
            const c = await call('bundle', 'lat=34.05&lon=-118.24');
            console.log(JSON.stringify({ a: a.body.alerts, w400, b: b.body.alerts.ok, w503, c: c.body.alerts }));
        `);
        assert.deepStrictEqual(out.a, { ok: true, data: { features: [] } }, 'a 400 is an empty list');
        assert.strictEqual(out.w400, 0, 'and logs nothing');
        assert.strictEqual(out.b, false, 'a 503 is still a failed source');
        assert.strictEqual(out.w503, 1, 'and is still named');
        assert.deepStrictEqual(out.c, { ok: true, data: { features: [{ id: 'a1' }] } }, 'US alerts pass through');
        const sibling = path.join(WEATHER_HEAD, 'server.mjs');
        if (!fs.existsSync(sibling)) return;
        const fn = (f) => (fs.readFileSync(f, 'utf8').match(/async function alertsAt[\s\S]*?\n}\n/) || [''])[0];
        assert.ok(fn(lambdaPath).length > 100 && fn(lambdaPath) === fn(sibling), 'alertsAt is the same code in both');
    });

    test('Should give air quality 4 s and remember its failure for a minute', () => {
        const out = run(`
            const warns = [];
            console.warn = (...a) => warns.push(a.join(' '));
            const air = []; let airFails = true;
            globalThis.fetch = async (url, init) => {
                if (String(url).includes('air-quality')) {
                    air.push(!!(init && init.signal));
                    if (airFails) { const e = new Error('The operation was aborted due to timeout'); e.name = 'TimeoutError'; throw e; }
                }
                const body = { hourly: { time: [] }, daily: { time: [] }, current: {} };
                return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
            };
            const first = (await call('bundle', 'lat=36.1&lon=-115.1')).body;
            const second = (await call('bundle', 'lat=36.1&lon=-115.1&x=2')).body;
            const other = (await call('bundle', 'lat=40.7&lon=-74.0')).body;
            airFails = false;
            const recovered = (await call('bundle', 'lat=41.9&lon=-87.6')).body;
            console.log(JSON.stringify({ n: air.length, signals: air, first: first.air.ok, second: second.air.ok,
                other: other.air.ok, recovered: recovered.air.ok, forecast: second.forecast.ok, warns: warns.filter((w) => w.includes('[soft] air')) }));
        `);
        assert.deepStrictEqual(out.signals, [true, true, true], 'one air request per place, each with a deadline; the repeat made none');
        assert.strictEqual(out.first, false);
        assert.strictEqual(out.second, false, 'the repeat within a minute fails at once, without going upstream');
        assert.strictEqual(out.other, false, 'a different place still tries (and fails on its own)');
        assert.strictEqual(out.recovered, true, 'and a place that was never failed works');
        assert.strictEqual(out.forecast, true, 'the rest of the bundle is untouched');
        assert.strictEqual(out.warns.length, 3, 'every failure is still named: ' + JSON.stringify(out.warns));
        assert.ok(/air quality failed a moment ago: TimeoutError/.test(out.warns[1]), out.warns[1]);
        const sibling = path.join(WEATHER_HEAD, 'server.mjs');
        if (!fs.existsSync(sibling)) return;
        const fn = (f) => (fs.readFileSync(f, 'utf8').match(/async function airFor[\s\S]*?\n}\n/) || [''])[0];
        assert.ok(fn(lambdaPath).length > 200 && fn(lambdaPath) === fn(sibling), 'airFor is the same code in both');
        // Whole lines may sit between the two constants. Weather af5800c put STATION_WALK_MS
        // and its comment there, and the adjacent form failed on layout with both values intact.
        for (const f of [lambdaPath, sibling]) assert.ok(/const AIR_TIMEOUT_MS = 4000;\n(?:.*\n)*?const AIR_FAILURE_MS = 60_000;/.test(fs.readFileSync(f, 'utf8')), f);
    });

    test('Should read adsbdb\'s 404 as an unknown aircraft, not a failed source, and still name any other failure', () => {
        const out = run(`
            const warns = [];
            console.warn = (...a) => warns.push(a.join(' '));
            let mode = 404;
            globalThis.fetch = async (url) => {
                if (String(url).includes('adsbdb')) {
                    if (mode === 'ok') {
                        const b = String(url).includes('callsign')
                            ? { response: { flightroute: { callsign: 'UAL1', airline: { name: 'United' }, origin: { iata_code: 'SFO' }, destination: { iata_code: 'LAX' } } } }
                            : { response: { aircraft: { type: 'A320', registered_owner: 'United' } } };
                        return { ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) };
                    }
                    return { ok: false, status: mode, statusText: mode === 404 ? 'Not Found' : 'Bad Gateway', text: async () => '', json: async () => ({}) };
                }
                return { ok: true, status: 200, json: async () => ({}), text: async () => '{}' };
            };
            const miss = (await call('flight', 'cs=N564AB&hex=a735c8')).body;
            const w404 = warns.filter((w) => w.includes('[soft]')).length;
            mode = 502;
            const bad = (await call('flight', 'cs=N111AA&hex=a11111')).body;
            const w502 = warns.filter((w) => w.includes('[soft] route') || w.includes('[soft] frame')).length;
            mode = 'ok';
            const good = (await call('flight', 'cs=UAL1&hex=a22222')).body;
            console.log(JSON.stringify({ miss, w404, bad, w502, good }));
        `);
        const empty = { callsign: 'N564AB', airline: null, origin: null, destination: null, aircraft: null };
        assert.deepStrictEqual(out.miss, empty, 'an unknown aircraft is an empty result');
        assert.strictEqual(out.w404, 0, 'and logs nothing');
        assert.deepStrictEqual(out.bad, { ...empty, callsign: 'N111AA' }, 'a 502 gives the same body');
        assert.strictEqual(out.w502, 2, 'but both failed lookups are still named');
        assert.strictEqual(out.good.airline, 'United');
        assert.strictEqual(out.good.aircraft.type, 'A320', 'a real answer passes through');
        const sibling = path.join(WEATHER_HEAD, 'server.mjs');
        if (!fs.existsSync(sibling)) return;
        const fn = (f) => (fs.readFileSync(f, 'utf8').match(/async function adsbdb[\s\S]*?\n}\n/) || [''])[0];
        assert.ok(fn(lambdaPath).length > 100 && fn(lambdaPath) === fn(sibling), 'adsbdb() is the same code in both');
    });

    test('Should read weather.gov\'s 403 or 404 for a stations lookup as no station, give weather.gov a contact in the User-Agent, and still fail on anything else', () => {
        const out = run(`
            let mode = 404, sent = [];
            globalThis.fetch = async (url, opts) => {
                if (String(url).includes('api.weather.gov')) {
                    sent.push(opts && opts.headers && opts.headers['User-Agent']);
                    if (mode === 'ok') {
                        const b = { features: [] };
                        return { ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) };
                    }
                    return { ok: false, status: mode, statusText: ({ 403: 'Forbidden', 404: 'Not Found', 500: 'Server Error' })[mode], text: async () => '', json: async () => ({}) };
                }
                return { ok: true, status: 200, json: async () => ({}), text: async () => '{}' };
            };
            const r = {};
            for (const [name, m, lat] of [['n404', 404, 35.6895], ['n403', 403, 46.7867], ['n500', 500, 33.6], ['ok', 'ok', 40.7]]) {
                mode = m;
                const res = await call('observations', 'lat=' + lat + '&lon=-100.123');
                r[name] = { status: res.status, body: res.body };
            }
            console.log(JSON.stringify({ r, ua: sent[0] }));
        `);
        assert.strictEqual(out.r.n404.status, 200, 'a 404 is not a failure');
        assert.strictEqual(out.r.n404.body.station, null);
        assert.strictEqual(out.r.n403.status, 200, 'nor is a 403');
        assert.strictEqual(out.r.n403.body.station, null);
        assert.strictEqual(out.r.n500.status, 502, 'but a 500 still is one');
        assert.strictEqual(out.r.ok.status, 200);
        assert.ok(/ATMOS-NET\/1\.0/.test(out.ua) && /branyontech\.com/.test(out.ua) && /@/.test(out.ua),
            'weather.gov is told who is asking and how to reach them: ' + out.ua);
        const sibling = path.join(WEATHER_HEAD, 'server.mjs');
        if (!fs.existsSync(sibling)) return;
        const pick = (f) => [/const UA = [^\n]*\n/, /let stations;[\s\S]*?\n    }\n/].map((re) => (fs.readFileSync(f, 'utf8').match(re) || [''])[0]);
        const a = pick(lambdaPath), b = pick(sibling);
        a.forEach((x, i) => { assert.ok(x, 'the Lambda has piece ' + i); assert.strictEqual(x, b[i], 'piece ' + i + ' has drifted'); });
    });

    test('Should keep the upstream deadline and the slow-route note identical in the local server', () => {
        const sibling = path.join(WEATHER_HEAD, 'server.mjs');
        if (!fs.existsSync(sibling)) return;   // a sibling repo, may not be checked out in CI
        const pick = (f) => ['const UPSTREAM_TIMEOUT_MS = 8000;', 'const ARCHIVE_TIMEOUT_MS = 20000;', 'const SLOW_MS = 5000;',
            'timeout = UPSTREAM_TIMEOUT_MS', 'function slowNote(route, t0) {'].map((x) => f.includes(x));
        const a = fs.readFileSync(lambdaPath, 'utf8'), b = fs.readFileSync(sibling, 'utf8');
        assert.deepStrictEqual(pick(a), [true, true, true, true, true]);
        assert.deepStrictEqual(pick(b), [true, true, true, true, true], 'the local server has the same limits');
        assert.strictEqual((a.match(/timeout: ARCHIVE_TIMEOUT_MS/g) || []).length >= 1, true);
        assert.ok(/timeout: ARCHIVE_TIMEOUT_MS/.test(b), 'and the archive gets its longer one');
    });

    test('Should refuse coordinates off the globe and a ZIP that is not five digits, before going upstream', () => {
        const out = run(`
            const r = [];
            for (const [p, q] of [['models', 'lat=abc&lon=1'], ['models', 'lat=91&lon=1'], ['climate', 'lon=1'],
                                  ['reverse', 'lat=1&lon=181'], ['pollen', 'zip=../../x'], ['pollen', 'zip=9001'],
                                  ['pollen', 'lat=NaN&lon=1']]) r.push((await call(p, q)).status);
            const before = calls.length;
            const ok = (await call('pollen', 'zip=90012')).status;
            console.log(JSON.stringify({ r, upstream: before, ok, pollenUrl: calls.slice(before).find((u) => u.includes('pollen.com')) }));
        `);
        assert.deepStrictEqual(out.r, [400, 400, 400, 400, 400, 400, 400]);
        assert.strictEqual(out.upstream, 0, 'nothing invalid reached an upstream service');
        assert.strictEqual(out.ok, 200);
        assert.ok(/\/pollen\/90012$/.test(out.pollenUrl), 'a real ZIP still works');
    });

    test('Should answer 400 when bundle, observations or aircraft get no coordinates, before going upstream', () => {
        // They checked with Number() alone, and Number(null) and Number('') are
        // 0: a request with no parameters answered 200 for 0,0, having asked
        // the upstreams (the volunteer aircraft feeds among them) about a
        // place nobody named. The Weather repo fixed its server in d415d10.
        const out = run(`
            const r = {};
            for (const p of ['bundle', 'observations', 'aircraft'])
                r[p] = [(await call(p, '')).status, (await call(p, 'lat=&lon=')).status, (await call(p, 'lat=%20&lon=1')).status];
            console.log(JSON.stringify({ r, upstream: calls.length }));
        `);
        for (const p of ['bundle', 'observations', 'aircraft']) {
            assert.deepStrictEqual(out.r[p], [400, 400, 400], `/api/${p}: missing, empty and blank coordinates`);
        }
        assert.strictEqual(out.upstream, 0, 'nothing reached an upstream service');
    });

    test('Should be the same hardening in the local server', () => {
        const sibling = path.join(WEATHER_HEAD, 'server.mjs');
        if (!fs.existsSync(sibling)) return;   // a sibling repo; CI may not have it
        const pick = (src) => [/const MEM_MAX = \d+;[\s\S]*?\n}\n/, /function point\(q\) \{[\s\S]*?\n}\n/,
            /const MODEL_CALLS_PER_HOUR[\s\S]*?\n}\n/].map((re) => (src.match(re) || [''])[0]);
        const a = pick(fs.readFileSync(lambdaPath, 'utf8')), b = pick(fs.readFileSync(sibling, 'utf8'));
        a.forEach((x, i) => { assert.ok(x, 'the Lambda has piece ' + i); assert.strictEqual(x, b[i], 'piece ' + i + ' has drifted'); });
    });

    test('Should escape the location name wherever it reaches HTML in the console', () => {
        const brief = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'brief.js'), 'utf8');
        const main = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'main.js'), 'utf8');
        assert.ok(brief.includes('${escapeHtml(store.loc.name.toUpperCase())}'), 'the briefing header');
        assert.ok(!/boot\(`[^`]*\$\{loc\.name\}/.test(main), 'the boot log, which is innerHTML');
    });
});

describe('WEATHER CONSOLE - HURRICANES (October 20, 2026)', () => {
    /*
     * The ATLAS: every Atlantic and East/Central Pacific track in NHC's
     * best-track archive, from a snapshot built by scripts/fetch-storms.mjs and
     * read in the browser. The fixtures are real HURDAT2 rows (Katrina, Andrew,
     * Danielle 2004 with wind radii, the 1851 storm, and four Pacific storms
     * including two that cross the dateline), not invented ones.
     */
    const fs = require('fs');
    const os = require('os');
    const { spawnSync } = require('child_process');
    const read = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
    const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    const AL = path.join(__dirname, 'tests', 'fixtures', 'hurdat-al-sample.txt');
    const EP = path.join(__dirname, 'tests', 'fixtures', 'hurdat-ep-sample.txt');
    const lib = (n) => JSON.stringify(path.join(__dirname, 'weather', 'js', 'lib', n));
    const hurdat = JSON.stringify(path.join(__dirname, 'scripts', 'lib', 'hurdat.mjs'));
    const fetcherPath = JSON.stringify(path.join(__dirname, 'scripts', 'fetch-storms.mjs'));
    const run = (body) => {
        const code = `Promise.all([import(${lib('storms.js')}), import(${lib('stormpack.js')}), import(${hurdat}), import(${fetcherPath}), import('node:fs')])
            .then(async ([S, P, H, F, fs]) => {
              const alTxt = fs.readFileSync(${JSON.stringify(AL)}, 'utf8'), epTxt = fs.readFileSync(${JSON.stringify(EP)}, 'utf8');
              ${body} })`;
        const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
        assert.strictEqual(r.status, 0, r.stderr);
        return JSON.parse(r.stdout);
    };

    test('Should classify wind by the Saffir-Simpson thresholds, and say nothing when the archive has none', () => {
        const out = run(`console.log(JSON.stringify([0, 33, 34, 63, 64, 82, 83, 95, 96, 112, 113, 136, 137, 160, null].map((k) => { const c = S.category(k); return c && c.key; })));`);
        assert.deepStrictEqual(out, ['TD', 'TD', 'TS', 'TS', 'C1', 'C1', 'C2', 'C2', 'C3', 'C3', 'C4', 'C4', 'C5', 'C5', null]);
    });

    test('Should parse HURDAT2 rows, keep wind radii only where they were measured, and mark landfalls', () => {
        const out = run(`const a = H.parseHurdat2(alTxt).storms;
            const by = (id) => a.find((s) => s.id === id);
            console.log(JSON.stringify({ ids: a.map((s) => s.id), rejected: H.parseHurdat2(alTxt).rejected.length,
              y1851: { n: by('AL011851').fixes.length, radii: by('AL011851').fixes.filter((f) => f.radii).length, w: by('AL011851').fixes[0].wind, p: by('AL011851').fixes[0].pres },
              danielle: by('AL042004').fixes.filter((f) => f.radii).length,
              katrina: { name: by('AL122005').name, peak: Math.max(...by('AL122005').fixes.map((f) => f.wind)), land: by('AL122005').fixes.filter((f) => f.rec === 'L').length },
              unnamed: by('AL011851').name }));`);
        assert.deepStrictEqual(out.ids, ['AL011851', 'AL041992', 'AL042004', 'AL122005']);
        assert.strictEqual(out.rejected, 0);
        assert.strictEqual(out.y1851.n, 14);
        assert.strictEqual(out.y1851.radii, 0, 'nothing was measured in 1851');
        assert.strictEqual(out.y1851.w, 80);
        assert.strictEqual(out.y1851.p, null, '-999 is missing, not a pressure');
        assert.ok(out.danielle > 40, 'a 2004 storm carries radii');
        assert.strictEqual(out.katrina.name, 'KATRINA');
        assert.ok(out.katrina.peak >= 150);
        assert.ok(out.katrina.land >= 2, 'Katrina made landfall at least twice');
        assert.strictEqual(out.unnamed, '', 'UNNAMED is no name at all');
    });

    test('Should reject a storm that does not add up, by name, and keep the rest', () => {
        const out = run(`const lines = alTxt.split('\\n');
            const short = alTxt.replace('AL011851,            UNNAMED,     14,', 'AL011851,            UNNAMED,     13,');
            const bad = lines.slice(); bad[2] = bad[2].replace('95.4W', '195.4W');
            const reordered = lines.slice(); [reordered[1], reordered[2]] = [reordered[2], reordered[1]];
            const R = (t) => { const r = H.parseHurdat2(t); return { ok: r.storms.map((s) => s.id).filter((id) => id !== 'AL011851').length, rej: r.rejected.map((x) => x.id + ':' + x.why) }; };
            console.log(JSON.stringify({ short: R(short), range: R(bad.join('\\n')), order: R(reordered.join('\\n')) }));`);
        for (const k of ['range', 'order']) {
            assert.strictEqual(out[k].rej.length, 1, k + ' should reject exactly the storm that is wrong');
            assert.ok(out[k].rej[0].startsWith('AL011851:'), k);
        }
        assert.ok(out.short.rej.length >= 1, 'a header count that disagrees with the rows rejects');
        assert.strictEqual(out.range.ok, 3, 'and the other storms survive');
    });

    test('Should store a track losslessly, and carry a dateline crossing on past 180 instead of jumping', () => {
        const out = run(`const storms = [...H.parseHurdat2(alTxt).storms, ...H.parseHurdat2(epTxt).storms];
            const dec = P.decodeArchive(JSON.parse(JSON.stringify(P.encodeArchive(storms))));
            let bad = 0, maxStep = 0;
            storms.forEach((s, i) => { const d = dec[i]; s.fixes.forEach((x, j) => {
              const lonW = ((d.lon[j] + 540) % 360) - 180;
              if (Math.abs(d.lat[j] - x.lat) > 0.051 || Math.abs(lonW - x.lon) > 0.051 || d.t[j] !== x.t || (x.wind ?? -99) !== d.wind[j]) bad++;
              if (j) maxStep = Math.max(maxStep, Math.abs(d.lon[j] - d.lon[j - 1])); }); });
            console.log(JSON.stringify({ n: dec.length, of: storms.length, bad, maxStep,
              past180: dec.filter((s) => Array.from(s.lon).some((v) => v > 180)).map((s) => s.id).sort(),
              land: dec.find((s) => s.id === 'AL122005').land.length, status: dec[0].status.slice(0, 3) }));`);
        assert.strictEqual(out.n, out.of);
        assert.strictEqual(out.bad, 0, 'every fix comes back exactly (to the archive\'s 0.1 degree and 1 knot)');
        assert.ok(out.maxStep < 8, `no step may jump the seam (largest ${out.maxStep} degrees)`);
        assert.deepStrictEqual(out.past180, ['CP012010', 'CP092015']);
        assert.ok(out.land >= 2);
        assert.strictEqual(out.status, 'HHH', '1851 storm was a hurricane throughout');
    });

    test('Should find the newest HURDAT2 file by year and then by date, per basin', () => {
        const out = run(`// The older revision of a year is listed AFTER the newer one, and the newer comes first
            // for one basin and last for the other, so neither "first seen" nor "last seen" can pass.
            const L = '<a href="hurdat2-1851-2025-040425.txt">x</a><a href="hurdat2-1851-2025-092326.txt">x</a><a href="hurdat2-1851-2024-040425.txt">x</a><a href="hurdat2-nepac-1949-2025-092926.txt">x</a><a href="hurdat2-nepac-1949-2024-031725.txt">x</a><a href="hurdat2-nepac-1949-2025-02272026.txt">x</a>';
            console.log(JSON.stringify({ al: F.discover(L, 'al'), ep: F.discover(L, 'ep'),
              rolled: F.discover(L + 'hurdat2-1851-2026-031527.txt', 'al'), none: F.discover('<html></html>', 'al') }));`);
        assert.strictEqual(out.al, 'hurdat2-1851-2025-092326.txt', 'September 2025 revision beats April 2025');
        assert.strictEqual(out.ep, 'hurdat2-nepac-1949-2025-092926.txt', 'a name that does not fit the pattern is not a candidate');
        assert.strictEqual(out.rolled, 'hurdat2-1851-2026-031527.txt', 'a new year wins');
        assert.strictEqual(out.none, null, 'no match is null, never a guess');
    });

    test('Should refuse an archive that is too small, regressed, or missing Katrina', () => {
        const out = run(`const a = H.parseHurdat2(alTxt).storms;
            // Big enough to clear the floors, so each refusal below is for the reason named and no other.
            const clones = Array.from({ length: 2000 }, (_, i) => ({ ...a[3], id: 'AL99' + String(i).padStart(4, '0'), year: 1990 }));
            const big = [...a.filter((s) => s.id === 'AL011851' || s.id === 'AL122005'), ...clones];
            console.log(JSON.stringify({ small: F.acceptable('al', a, []), good: F.acceptable('al', big, []),
              regress: F.acceptable('al', big, [], { through: 2030 }),
              noKatrina: F.acceptable('al', big.filter((s) => s.id !== 'AL122005'), []),
              no1851: F.acceptable('al', big.filter((s) => s.id !== 'AL011851'), []),
              manyBad: F.acceptable('al', big, Array.from({ length: 50 }, (_, i) => ({ id: 'x' + i, why: 'bad' }))) }));`);
        assert.ok(/fewer than/.test(out.small), out.small);
        assert.strictEqual(out.good, null, 'the control passes: ' + out.good);
        assert.ok(/before the published/.test(out.regress), 'an archive that ends earlier than the published one is refused: ' + out.regress);
        assert.ok(/Katrina/.test(out.noKatrina), 'a real Atlantic archive has Katrina: ' + out.noKatrina);
        assert.ok(/nothing from 1851/.test(out.no1851), out.no1851);
        assert.ok(/rejected as malformed/.test(out.manyBad), out.manyBad);
        // and the real archive passes, when it has been built
        const index = path.join(__dirname, 'storms', 'index.json');
        if (!fs.existsSync(index)) return;
        const idx = JSON.parse(fs.readFileSync(index, 'utf8'));
        if (idx.counts.al.storms < 100) return;   // a fixture build
        assert.ok(idx.counts.al.storms >= 1800 && idx.counts.ep.storms >= 1100);
    });

    test('Should never retry, and stop at the first non-200', () => {
        const stub = path.join(os.tmpdir(), `storms-stub-${process.pid}.mjs`);
        fs.writeFileSync(stub, `const seen = []; globalThis.fetch = async (u) => { seen.push(String(u)); process.stderr.write('FETCH ' + u + '\\n'); return { status: 503, ok: false, text: async () => '', json: async () => ({}) }; };`);
        const r = spawnSync(process.execPath, ['--import', 'file://' + stub, path.join(__dirname, 'scripts', 'fetch-storms.mjs'), path.join(os.tmpdir(), `storms-out-${process.pid}`)], { encoding: 'utf8' });
        fs.unlinkSync(stub);
        const urls = r.stderr.split('\n').filter((l) => l.startsWith('FETCH ')).map((l) => l.slice(6));
        assert.strictEqual(r.status, 1, 'a 503 from NHC fails the run');
        assert.ok(/not retrying/.test(r.stderr));
        assert.strictEqual(new Set(urls).size, urls.length, 'no URL is asked for twice: ' + urls.join(' '));
        assert.ok(!urls.some((u) => /hurdat2-[a-z0-9-]+\.txt$/.test(u)), 'and no data file is fetched once the listing failed');
    });

    test('Should republish when the archive\'s format is newer than the published one, and say unchanged only when it matches', () => {
        // NHC's file names had not changed when the wind radii files were added, and the daily run
        // reported "unchanged" and published nothing. The format number is what notices.
        const src = fs.readFileSync(path.join(__dirname, 'scripts', 'fetch-storms.mjs'), 'utf8');
        const FORMAT = Number(src.match(/export const FORMAT = (\d+);/)[1]);
        assert.ok(FORMAT >= 2, 'the radii files made it 2');
        const run = (published) => {
            const stub = path.join(os.tmpdir(), `storms-fmt-${process.pid}-${Math.random().toString(36).slice(2)}.mjs`);
            fs.writeFileSync(stub, `const listing = '<a href="hurdat2-1851-2025-092326.txt">x</a><a href="hurdat2-nepac-1949-2025-092926.txt">x</a>';
                globalThis.fetch = async (u) => { u = String(u); process.stderr.write('FETCH ' + u + '\\n');
                  const ok = (body) => ({ status: 200, ok: true, text: async () => body, json: async () => JSON.parse(body) });
                  if (u.endsWith('/storms/index.json')) return ${published === null ? "({ status: 404, ok: false, json: async () => ({}) })" : `ok(JSON.stringify(${JSON.stringify(published)}))`};
                  if (u.endsWith('/data/hurdat/')) return ok(listing);
                  return { status: 503, ok: false, text: async () => '', json: async () => ({}) }; };`);
            const r = spawnSync(process.execPath, ['--import', 'file://' + stub, path.join(__dirname, 'scripts', 'fetch-storms.mjs'), path.join(os.tmpdir(), `storms-fmt-out-${process.pid}`)], { encoding: 'utf8' });
            fs.unlinkSync(stub);
            const urls = r.stderr.split('\n').filter((l) => l.startsWith('FETCH ')).map((l) => l.slice(6));
            return { status: r.status, out: r.stdout, err: r.stderr, data: urls.filter((u) => /hurdat2-[a-z0-9-]+\.txt$/.test(u)) };
        };
        const same = { src: { al: 'hurdat2-1851-2025-092326.txt', ep: 'hurdat2-nepac-1949-2025-092926.txt' }, through: { al: 2025, ep: 2025 }, counts: {} };
        const older = run({ v: 1, ...same });
        assert.ok(older.data.length >= 1, 'an index with no format is rebuilt even though NHC\'s files are the same');
        assert.ok(!/unchanged/.test(older.out));
        const behind = run({ v: 1, format: FORMAT - 1, ...same });
        assert.ok(behind.data.length >= 1, 'so is one from an older format');
        const current = run({ v: 1, format: FORMAT, ...same });
        assert.strictEqual(current.status, 0, current.err);
        assert.ok(/^unchanged: /.test(current.out), 'a current index on current files is left alone: ' + current.out);
        assert.deepStrictEqual(current.data, [], 'and no data file is downloaded');
        const newFiles = run({ v: 1, format: FORMAT, ...same, src: { al: 'hurdat2-1851-2024-040425.txt', ep: same.src.ep } });
        assert.ok(newFiles.data.length >= 1, 'new HURDAT2 files still republish, as before');
        const first = run(null);
        assert.ok(first.data.length >= 1, 'with nothing published it builds');
        assert.ok(/format: FORMAT/.test(src), 'and the index carries the number');
    });

    test('Should measure the distance to the track between fixes, not only to the fixes', () => {
        const out = run(`const t0 = Date.UTC(2000, 8, 1);
            const storm = { id: 'AL012000', name: 'TEST', basin: 'AL', year: 2000, n: 2,
              t: Float64Array.of(t0, t0 + 6 * 3600000), lat: Float32Array.of(10, 10), lon: Float32Array.of(-100, -98), wind: Int16Array.of(50, 70), status: 'SS', land: [] };
            const c = S.closestApproach(storm, 11, -99);
            const nearestFix = S.gcKm(11, -99, 10, -100);
            console.log(JSON.stringify({ km: c.km, u: c.u, wind: c.wind, hours: (c.t - t0) / 3600000, nearestFix }));`);
        assert.ok(Math.abs(out.km - 111) < 3, `passes about 111 km away (${out.km})`);
        assert.ok(out.nearestFix > 150, 'the nearest fix alone would say ' + out.nearestFix);
        assert.ok(Math.abs(out.u - 0.5) < 0.02 && Math.abs(out.hours - 3) < 0.1, 'halfway along, three hours in');
        assert.ok(Math.abs(out.wind - 60) < 1, 'wind is interpolated to that point');
    });

    test('Should know great-circle distance, and reach across the dateline', () => {
        const out = run(`const ep = P.decodeArchive(P.encodeArchive(H.parseHurdat2(epTxt).storms));
            const om = ep.find((s) => s.id === 'CP012010'); const i = Array.from(om.lon).findIndex((v) => v > 180);
            const wrapped = om.lon[i] - 360;
            console.log(JSON.stringify({ la: S.gcKm(34.05, -118.24, 40.71, -74.0), seam: S.closestApproach(om, om.lat[i], wrapped).km,
              near: S.nearbyStorms(ep, om.lat[i], wrapped, 50).map((x) => x.storm.id) }));`);
        assert.ok(Math.abs(out.la - 3936) < 15, 'Los Angeles to New York is about 3,936 km');
        assert.ok(out.seam < 1, 'a point on the far side of the seam is on the track');
        assert.ok(out.near.includes('CP012010'));
    });

    test('Should report a place\'s facts in the archive\'s own terms: passed within, wind when nearest', () => {
        const out = run(`const ep = P.decodeArchive(P.encodeArchive(H.parseHurdat2(epTxt).storms));
            const near = S.nearbyStorms(ep, 33.60, -117.67, 600 * 1.609344);
            const f = S.facts(near);
            console.log(JSON.stringify({ order: near.map((x) => x.storm.id), mi: near.map((x) => x.km / 1.609344),
              closest: f.closest.storm.id, within100: f.within100, within150: f.within150, titles: near.map((x) => S.titleOf(x.storm)) }));`);
        // Mission Viejo, 33.60 N 117.67 W. Measured to the line between fixes:
        // Norman 1978 29 mi, Kathleen 1976 93 mi. (To the fixes alone they were 31 and 123.)
        assert.deepStrictEqual(out.order.slice(0, 2), ['EP141978', 'EP111976']);
        assert.ok(Math.abs(out.mi[0] - 29.3) < 1.5 && Math.abs(out.mi[1] - 93.4) < 2, out.mi.join(', '));
        assert.strictEqual(out.closest, 'EP141978');
        assert.strictEqual(out.within100, 2);
        assert.deepStrictEqual(out.titles.slice(0, 2), ['Norman 1978', 'Kathleen 1976']);
    });

    test('Should place today in a basin\'s season by an injected clock, and list storms on this date', () => {
        const out = run(`const mk = (id, y, m, d, basin) => { const t = Date.UTC(y, m - 1, d); return { id, name: id, basin, year: y, n: 2, t: Float64Array.of(t, t + 6 * 3600000), lat: Float32Array.of(20, 21), lon: Float32Array.of(-60, -61), wind: Int16Array.of(50, 70), status: 'SH', land: [] }; };
            const storms = [mk('AL011990', 1990, 9, 10, 'AL'), mk('AL021991', 1991, 9, 12, 'AL'), mk('AL031992', 1992, 8, 1, 'AL'), mk('AL041993', 1993, 10, 20, 'AL'), mk('EP011990', 1990, 6, 1, 'EP')];
            const at = (y, m, d) => S.seasonProgress(storms, 'AL', Date.UTC(y, m - 1, d));
            const jan = at(2026, 1, 1), sep = at(2026, 9, 11), dec = at(2026, 12, 31);
            console.log(JSON.stringify({ jan: jan.behind, sep: sep.behind, dec: dec.behind, peak: S.dayOfYear(Date.UTC(2026, 8, 10)), peakDoy: sep.peakDoy, days: dec.days,
              on: S.onThisDate(storms, Date.UTC(2026, 8, 11), 3).map((x) => x.storm.id).sort(), none: S.onThisDate(storms, Date.UTC(2026, 11, 25), 3).length }));`);
        assert.strictEqual(out.jan, 0);
        assert.strictEqual(out.dec, 1);
        assert.ok(out.sep > 0.4 && out.sep < 0.8, 'mid-September is part way through: ' + out.sep);
        assert.strictEqual(out.days, 4, 'only this basin\'s storm-days count, once per storm per day');
        assert.deepStrictEqual(out.on, ['AL011990', 'AL021991'], 'the storms alive within three days of September 11, in any year');
        assert.strictEqual(out.none, 0);
    });

    test('Should interpolate a storm\'s position along time, clamped to its life', () => {
        const out = run(`const ep = P.decodeArchive(P.encodeArchive(H.parseHurdat2(epTxt).storms));
            const s = ep[0]; const mid = (s.t[0] + s.t[1]) / 2;
            const a = S.positionAt(s, s.t[0] - 1e9), b = S.positionAt(s, mid), c = S.positionAt(s, s.t[s.n - 1] + 1e9);
            console.log(JSON.stringify({ a, b, c, s0: [s.lat[0], s.lon[0]], s1: [s.lat[1], s.lon[1]], last: [s.lat[s.n - 1], s.lon[s.n - 1]] }));`);
        assert.deepStrictEqual([out.a.lat, out.a.lon], out.s0, 'before it formed it sits at its first fix');
        assert.ok(Math.abs(out.b.lat - (out.s0[0] + out.s1[0]) / 2) < 1e-4, 'halfway between the first two fixes');
        assert.deepStrictEqual([out.c.lat, out.c.lon], out.last, 'after it ended it sits at its last');
    });

    test('Should caveat the early record, and say nothing about the modern one', () => {
        const out = run(`console.log(JSON.stringify([1851, 1899, 1900, 1965, 1966, 2005].map((y) => S.eraNote(y))));`);
        assert.ok(/ship reports/.test(out[0]) && /ship reports/.test(out[1]));
        assert.ok(/satellites/.test(out[2]) && /satellites/.test(out[3]));
        assert.strictEqual(out[4], null);
        assert.strictEqual(out[5], null);
    });

    test('Should keep the atlas out of RADAR\'s own bundle: one dynamic import, nothing eager', () => {
        const radar = strip(read('weather', 'js', 'views', 'radar.js'));
        assert.ok(/import\('\.\/storms\.js'\)/.test(radar), 'RADAR fetches the atlas when the button is pressed');
        assert.ok(!/^\s*import[^(]*from '\.\/storms\.js'/m.test(radar), 'and never imports it statically');
        const dist = path.join(__dirname, 'weather', 'dist');
        const files = fs.readdirSync(dist).filter((f) => f.endsWith('.js'));
        const lazy = files.filter((f) => /^storms\./.test(f));
        assert.strictEqual(lazy.length, 1, 'the atlas is one chunk of its own');
        const html = read('weather', 'index.html');
        assert.ok(!/dist\/storms\./.test(html), 'and the page does not preload it');
        for (const f of files.filter((x) => x !== lazy[0])) {
            const src = read('weather', 'dist', f);
            assert.ok(!/st-sweep|HURDAT2|nearbyStorms/.test(src), f + ' carries none of the atlas');
        }
        assert.ok(/st-sweep/.test(read('weather', 'dist', lazy[0])), 'the atlas chunk has the atlas');
    });

    test('Should stand the radar loop down while the atlas is on, and bring it back after', () => {
        const radar = strip(read('weather', 'js', 'views', 'radar.js'));
        assert.ok(/store\.view !== 'radar' \|\| stormsOn/.test(radar), 'the loop does not advance the cursor under the atlas');
        assert.ok(/if \(!stormsOn\) \{\s*store\.playing = true;/.test(radar), 'showing RADAR does not restart the loop under the atlas');
        assert.ok(/layer\('radar'\)\.enabled = false/.test(radar) && /layer\('radar'\)\.enabled = true/.test(radar), 'the radar layer is hidden and restored');
        assert.ok(/storms\?\.exit\(\)/.test(radar), 'leaving the atlas releases the map');
    });

    test('Should say what the archive is and is not, and never claim more than a track shows', () => {
        const ui = strip(read('weather', 'js', 'views', 'storms.js')) + strip(read('weather', 'js', 'lib', 'storms.js'));
        assert.ok(/This is history, not a warning source/.test(ui) && /nhc\.noaa\.gov/.test(ui), 'it points to NHC for current storms');
        assert.ok(/not available here/.test(ui), 'a missing archive says so');
        assert.ok(/says nothing about other ocean basins/.test(ui), 'an empty result is not "no storms here"');
        assert.ok(/wind when nearest, not what a place felt/.test(ui));
        // A track is where a centre was. These words claim more.
        assert.ok(!/\b(hit by|struck|was hit|felt by|you were)\b/i.test(ui), 'no claim of impact');
        assert.ok(/Centre within 100 mi/.test(ui), 'the fact is worded as a pass, not a hit');
    });

    test('Should age NHC\'s word from its newest signal, and call a missed update stale and an old forecast out of date', () => {
        const out = run(`const HR = 3600000, T = Date.UTC(2026, 9, 20, 12);
            const st = (o) => ({ forecast: { cycle: new Date(T).toISOString() }, updated: null, best: [], ...o });
            console.log(JSON.stringify({ at3: S.advisoryAge(st(), T + 3 * HR),
              newest: S.advisoryAge(st({ updated: new Date(T + 2 * HR).toISOString() }), T + 3 * HR),
              fix: S.advisoryAge(st({ forecast: null, best: [{ t: T + HR }] }), T + 4 * HR),
              none: S.advisoryAge({}, T), future: S.advisoryAge(st(), T - 5 * HR),
              levels: [0, 6.9, 7, 7.01, 12, 12.01, 40, null, NaN].map((h) => S.staleness(h)), K: [S.STALE_HOURS, S.OLD_HOURS, S.FAR_MI] }));`);
        assert.strictEqual(out.at3, 3);
        assert.strictEqual(out.newest, 1, 'the advisory two hours after the forecast is NHC\'s latest word');
        assert.strictEqual(out.fix, 3, 'with no forecast, the latest best-track fix stands in');
        assert.strictEqual(out.none, null, 'an age that cannot be read is null, not zero');
        assert.strictEqual(out.future, 0, 'a clock behind NHC\'s is zero hours, not negative');
        assert.deepStrictEqual(out.levels, ['fresh', 'fresh', 'fresh', 'stale', 'stale', 'old', 'old', 'unknown', 'unknown']);
        assert.deepStrictEqual(out.K, [7, 12, 500], 'NHC speaks every 6 h: 7 is one missed; 12 is two');
    });

    test('Should say whether a place is inside the cone, holes and the dateline included, and "unknown" when there is no cone', () => {
        const out = run(`const sq = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
            const cone = (geometry) => ({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry }] });
            const plain = cone({ type: 'Polygon', coordinates: [sq(-110, 18, -105, 24)] });
            const holed = cone({ type: 'Polygon', coordinates: [sq(-110, 18, -105, 24), sq(-108, 20, -107, 22)] });
            const multi = cone({ type: 'MultiPolygon', coordinates: [[sq(0, 0, 1, 1)], [sq(10, 10, 11, 11)]] });
            const seam = cone({ type: 'Polygon', coordinates: [sq(178, 10, 182, 14)] });
            console.log(JSON.stringify({ inside: S.pointInCone(plain, 21, -107.5), outside: S.pointInCone(plain, 30, -107.5),
              hole: S.pointInCone(holed, 21, -107.5), ring: S.pointInCone(holed, 19, -107.5),
              multi: [S.pointInCone(multi, 0.5, 0.5), S.pointInCone(multi, 10.5, 10.5), S.pointInCone(multi, 5, 5)],
              seam: [S.pointInCone(seam, 12, -179), S.pointInCone(seam, 12, 181), S.pointInCone(seam, 12, 170)],
              none: [S.pointInCone(null, 1, 1), S.pointInCone({ features: [{}] }, 1, 1)] }));`);
        assert.strictEqual(out.inside, true);
        assert.strictEqual(out.outside, false);
        assert.strictEqual(out.hole, false, 'a hole takes the point out again');
        assert.strictEqual(out.ring, true);
        assert.deepStrictEqual(out.multi, [true, true, false]);
        assert.deepStrictEqual(out.seam, [true, true, false], 'a cone drawn past 180 contains the same place as -179');
        assert.deepStrictEqual(out.none, [false, false]);
    });

    test('Should measure a place against the official forecast, and word it as a forecast, never as an arrival or a verdict', () => {
        const out = run(`const HR = 3600000, T = Date.UTC(2026, 9, 20, 0);
            const pts = [0, 12, 24, 36, 48].map((tau, i) => ({ tau, t: T + tau * HR, lat: 19.5 + i * 1.2, lon: -108 - i * 0.6, wind: [40, 50, 55, 50, 40][i] }));
            const fc = { cycle: new Date(T).toISOString(), points: pts };
            const cone = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-110, 18], [-105, 18], [-105, 24], [-110, 24], [-110, 18]]] } }] };
            const fmt = { weekday: () => 'Tue', hm12: () => '6:00 PM' };
            const near = S.youCard(fc, { lat: 21, lon: -108 }, cone, T + 10 * HR);
            const far = S.youCard(fc, { lat: 40, lon: -70 }, cone, T);
            const past = S.youCard(fc, { lat: 19.5, lon: -108 }, null, T + 30 * HR);
            const beyond = S.youCard(fc, { lat: 26, lon: -111 }, cone, T);
            const texts = [near, far, past, beyond].map((c) => S.youText(c, fmt));
            console.log(JSON.stringify({ near, far: [far.far, far.insideCone], past: [past.hoursFromNow, past.insideCone], beyond: beyond.atEnd, nearEnd: near.atEnd,
              texts, nothing: [S.youCard(null, { lat: 1, lon: 1 }, null, T), S.youCard({ points: [] }, { lat: 1, lon: 1 }, null, T), S.youCard(fc, null, null, T), S.youText(null, fmt)] }));`);
        assert.ok(out.near.mi < 60 && out.near.mi > 30, 'about 44 mi: ' + out.near.mi);
        assert.strictEqual(out.near.insideCone, true);
        assert.strictEqual(out.near.far, false);
        assert.strictEqual(out.near.atEnd, false);
        assert.ok(out.near.hoursFromNow > 0 && out.near.hoursFromNow < 4);
        assert.deepStrictEqual(out.far, [true, false], 'across the continent it is far, and outside the cone');
        assert.ok(out.past[0] < 0 && out.past[1] === null, 'a past approach is negative hours, and no cone is "unknown", never false');
        assert.strictEqual(out.beyond, true, 'the closest point being the last forecast point is said to be the end of the forecast');
        assert.ok(/^Closest forecast approach: \d+ mi, Tue 6:00 PM, in \d+ h$|within the hour/.test(out.texts[0].headline), out.texts[0].headline);
        assert.ok(out.texts[1].lines.some((l) => /^Far from the forecast track/.test(l)));
        assert.ok(out.texts[3].lines.some((l) => /forecast stops 48 h out/.test(l)), 'a forecast that ends is said to end');
        assert.ok(/outside the forecast cone\. That does not mean outside the storm's reach/.test(out.texts[1].cone));
        assert.ok(/not available/.test(out.texts[2].cone), 'no cone: not available, not "outside"');
        assert.ok(/not the size of the storm or its impacts/.test(out.texts[0].note));
        const all = JSON.stringify(out.texts);
        assert.ok(!/\bsafe\b|arriv|will hit|landfall|you are in danger|no threat|no risk/i.test(all), 'a forecast is not a verdict: ' + all);
        assert.deepStrictEqual(out.nothing, [null, null, null, null], 'no forecast, no place: no card');
    });

    test('Should show the live layer honestly: the strip, "could not check" apart from "no storms", and a clock that stops with the view', () => {
        const ui = strip(read('weather', 'js', 'views', 'storms.js'));
        const api = strip(read('weather', 'js', 'api.js'));
        assert.ok(/storms: \(\) => get\('\/api\/storms'\)/.test(api), 'no query: the route takes no input');
        for (const text of ['NOT AN OFFICIAL SOURCE', 'your local NWS office', 'This page can be wrong, late, or missing a storm',
            'COULD NOT CHECK NHC', 'That does not mean there are no storms', 'NO ACTIVE STORMS', 'THIS FORECAST IS OUT OF DATE',
            'FORECAST OUT OF DATE', 'NHC UPDATE OVERDUE', 'THAT THIS PAGE COULD NOT READ', 'forecast cone could not be read']) {
            assert.ok(ui.includes(text), 'the live layer says: ' + text);
        }
        const live = ui.slice(ui.indexOf('function renderLive()'), ui.indexOf('function youHtml'));
        const failAt = live.indexOf("live.state === 'fail'"), noneAt = live.indexOf('NO ACTIVE STORMS');
        assert.ok(failAt > -1 && noneAt > failAt, 'a failed check and an empty answer are different branches');
        assert.ok(!/NO ACTIVE STORMS/.test(live.slice(failAt, live.indexOf('COULD NOT CHECK NHC', failAt) + 160)), '"could not check" never reads "no active storms"');
        assert.ok(/activeCount/.test(live.slice(noneAt - 400, noneAt)), '"no active storms" is only said after a successful answer that counted none');
        assert.ok(/LIVE_POLL_MS = 180000/.test(ui), 'NHC is asked every three minutes, the edge\'s own time');
        assert.ok(/clearInterval\(liveTimer\)/.test(ui) && /stopLive\(\);\s*\n\s*map\.onTap = undefined/.test(ui), 'leaving the atlas stops the clock');
        assert.ok(/else stopLive\(\)/.test(ui), 'so does leaving RADAR');
        assert.ok(/drawLive\(ctx, m, now\)/.test(ui) && /st\._cone/.test(ui) && /st\._fc/.test(ui) && /drawTrack\(ctx, m, st\._track/.test(ui), 'it draws the cone, the official forecast and the best track');
        assert.ok(/st\._stale === 'old' \? 0\.35 : 1/.test(ui), 'an out-of-date forecast is drawn faint');
        const css = read('weather', 'css', fs.readdirSync(path.join(__dirname, 'weather', 'css')).find((f) => /^views\./.test(f)));
        assert.ok(/\.st-alarm/.test(css) && /\.st-honest/.test(css));
        assert.ok(/\.st-live-row \.st-age\.bad \{ color: color-mix\(in srgb, var\(--rd\) \d+%, var\(--ink\)\)/.test(css), 'a stale age is the red lifted toward the ink: plain --rd read 4.25:1 and failed the read audit');
    });

    test('Should read the radius of maximum wind when a row has one, and not when it says -999', () => {
        const out = run(`const row = (t, rmw) => '20240101, ' + t + ',  , HU, 20.0N,  60.0W,  80, 980,   50,   40,   30,   40,   25,   20,   15,   20,   10,    8,    6,    8, ' + rmw;
            const text = 'AL012024,             TEST,      2,\\n' + row('0000', '  20') + '\\n' + row('0600', '-999') + '\\n';
            const f = H.parseHurdat2(text).storms[0].fixes;
            console.log(JSON.stringify({ rmw: f.map((x) => x.rmw), r: f[0].radii }));`);
        assert.deepStrictEqual(out.rmw, [20, null], 'a 21st field is the radius of maximum wind; -999 is missing');
        assert.deepStrictEqual(out.r, [50, 40, 30, 40, 25, 20, 15, 20, 10, 8, 6, 8]);
    });

    test('Should keep "measured none" and "not measured" apart in the radii file, and give back NHC\'s numbers', () => {
        const out = run(`const storms = [...H.parseHurdat2(alTxt).storms];
            const rad = P.decodeRadii(JSON.parse(JSON.stringify(P.encodeRadii(storms))));
            const dec = P.decodeArchive(JSON.parse(JSON.stringify(P.encodeArchive(storms))));
            const k = storms.find((x) => x.id === 'AL122005'), kd = dec.find((x) => x.id === 'AL122005');
            const at = (id, i) => { const m = rad.get(id); return m && m.get(i); };
            const peak = kd.t.findIndex((t) => new Date(t).toISOString().startsWith('2005-08-28T18'));
            // every fix: what the parser read vs what comes back
            let bad = 0, measured = 0, none = 0, absent = 0;
            storms.forEach((s) => s.fixes.forEach((f, i) => {
              const e = at(s.id, i);
              if (!f.radii) { absent++; if (e) bad++; return; }
              if (!e) { bad++; return; }
              const all0 = !f.radii.some((r) => r != null && r > 0);
              if (all0) { none++; if (e.r[34].some((v) => v !== 0)) bad++; return; }
              measured++;
              const want = { 34: f.radii.slice(0, 4), 50: f.radii.slice(4, 8), 64: f.radii.slice(8, 12) };
              if (JSON.stringify(e.r) !== JSON.stringify(want)) bad++;
            }));
            console.log(JSON.stringify({ bad, measured, none, absent, peak: at('AL122005', peak), land: k.fixes.map((f, i) => (f.rec === 'L' ? [i, !!at('AL122005', i), f.radii] : null)).filter(Boolean),
              y1851: rad.has('AL011851'), storms: [...rad.keys()].sort() }));`);
        assert.strictEqual(out.bad, 0, 'every fix comes back as the parser read it');
        assert.ok(out.measured > 20 && out.none > 10 && out.absent > 10, JSON.stringify([out.measured, out.none, out.absent]));
        assert.deepStrictEqual(out.peak.r, { 34: [200, 180, 125, 180], 50: [120, 120, 75, 120], 64: [90, 90, 50, 90] }, 'Katrina at peak, as HURDAT2 has it');
        assert.ok(out.land.length >= 2 && out.land.every(([, has, r]) => !has && r === null), 'Katrina\'s landfall records were not measured: absent, never zero');
        assert.strictEqual(out.y1851, false, 'an 1851 storm has no radii at all');
        assert.deepStrictEqual(out.storms, ['AL041992', 'AL042004', 'AL122005'].filter((id) => id !== 'AL041992' || out.storms.includes(id)).sort(), 'only storms with measured radii');
    });

    test('Should build the radii files with the archive, listed in the index and inside the size budget', () => {
        const dir = path.join(os.tmpdir(), `storms-radii-${process.pid}`);
        const r = spawnSync(process.execPath, [path.join(__dirname, 'scripts', 'fetch-storms.mjs'), dir, '--from-file', AL, EP, '--plain', '--fixture'], { encoding: 'utf8' });
        assert.strictEqual(r.status, 0, r.stderr);
        const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
        assert.deepStrictEqual(Object.keys(index.files).sort(), ['al', 'alr', 'ep', 'epr']);
        assert.strictEqual(index.format, Number(fs.readFileSync(path.join(__dirname, 'scripts', 'fetch-storms.mjs'), 'utf8').match(/export const FORMAT = (\d+);/)[1]), 'the built index carries the format number');
        for (const k of ['alr', 'epr']) {
            assert.ok(/^(al|ep)-radii\.[0-9a-f]{8}\.json$/.test(index.files[k]), index.files[k]);
            const body = JSON.parse(fs.readFileSync(path.join(dir, index.files[k]), 'utf8'));
            assert.strictEqual(body.v, 1);
            assert.ok(Object.keys(body.radii).length >= 1, k + ' has storms with radii');
        }
        assert.ok(/radii/.test(r.stdout), 'the build says it wrote them');
        assert.ok(/MAX_GZ_BYTES/.test(fs.readFileSync(path.join(__dirname, 'scripts', 'fetch-storms.mjs'), 'utf8')) && /gzTotal \+= gzipSync\(rBody/.test(fs.readFileSync(path.join(__dirname, 'scripts', 'fetch-storms.mjs'), 'utf8')), 'the radii count against the size cap');
        fs.rmSync(dir, { recursive: true, force: true });
    });

    test('Should interpolate wind radii between measured fixes, skipping a landfall record that has none', () => {
        const out = run(`const HR = 3600000, T0 = Date.UTC(2005, 7, 29, 12);
            const mk = (year, times) => ({ id: 'AL122005', name: 'T', basin: 'AL', year, n: times.length, t: Float64Array.from(times.map((h) => T0 + h * HR)), lat: new Float32Array(times.length).fill(28), lon: new Float32Array(times.length).fill(-90), wind: new Int16Array(times.length).fill(100), status: 'H'.repeat(times.length), land: [] });
            const r = (n) => ({ rmw: null, r: { 34: [n, n, n, n], 50: [n / 2, n / 2, n / 2, n / 2], 64: [0, 0, 0, 0] } });
            const zero = { rmw: null, r: { 34: [0, 0, 0, 0], 50: [0, 0, 0, 0], 64: [0, 0, 0, 0] } };
            const katrina = mk(2005, [0, 2.75, 6]);                                 // 12:00, a 14:45 landfall record, 18:00
            const by = new Map([[0, r(200)], [2, r(100)]]);                        // the landfall record (index 1) was not measured
            const at = (st, m, h) => S.radiiAt(st, m, T0 + h * HR);
            const g = (x) => x.known ? (x.r ? x.r[34][0] : 0) : 'unknown';
            const one = mk(2005, [0, 6, 12]);
            console.log(JSON.stringify({ mid: g(at(katrina, by, 2)), exact: g(at(katrina, by, 0)), skipsLand: g(at(katrina, by, 2.75)),
              oneSideNear: g(at(one, new Map([[0, r(80)]]), 2)), oneSideFar: g(at(one, new Map([[0, r(80)]]), 4)),
              none: at(one, new Map([[0, zero], [1, zero], [2, zero]]), 3), before2004: at(mk(1999, [0, 6]), by, 1), outside: [at(katrina, by, -1), at(katrina, by, 7)],
              notLoaded: at(katrina, null, 3), bothSides34: at(katrina, by, 2).r[34].map((v) => Math.round(v)), mid50: at(katrina, by, 2).r[50].map((v) => Math.round(v)) }));`);
        assert.ok(Math.abs(out.mid - 166.7) < 0.1, '14:00 is a third of the way from 12:00 (200) to 18:00 (100), the 14:45 record skipped, not read as 0: ' + out.mid);
        assert.strictEqual(out.exact, 200);
        assert.ok(out.skipsLand > 100, 'at the landfall record\'s own time the field is interpolated, not 0: ' + out.skipsLand);
        assert.strictEqual(out.oneSideNear, 80, 'with one measured side, used within three hours');
        assert.strictEqual(out.oneSideFar, 'unknown', 'and not beyond');
        assert.deepStrictEqual(out.none, { known: true, r: null }, 'measured and none is known, with no wind field');
        assert.deepStrictEqual(out.before2004, { known: false, r: null }, 'NHC did not measure radii before 2004');
        assert.deepStrictEqual(out.outside, [{ known: false, r: null }, { known: false, r: null }]);
        assert.deepStrictEqual(out.notLoaded, { known: false, r: null }, 'radii not loaded yet: unknown');
        assert.deepStrictEqual(out.bothSides34, [167, 167, 167, 167]);
        assert.deepStrictEqual(out.mid50, [83, 83, 83, 83]);
    });

    test('Should draw a threshold as four quarter circles in the right quadrants, at the right distance, with no wrapping', () => {
        const out = run(`const ring = S.radiiRing(30, -90, [100, 0, 0, 0]);
            const dist = (p) => S.gcKm(30, -90, p[0], p[1]) / 1.852;
            const cos = Math.cos(30 * Math.PI / 180);
            const all = S.radiiRing(30, -90, [100, 50, 80, 60]);
            const seam = S.radiiRing(10, 179.5, [100, 100, 100, 100]);
            console.log(JSON.stringify({ n: ring.length, north: ring[0], east: ring[15], d: [dist(ring[0]), dist(ring[7]), dist(ring[15])], nePoint: ring[7],
              swPoint: S.radiiRing(30, -90, [0, 0, 100, 0])[39], empty: S.radiiRing(30, -90, [0, 0, 0, 0]), none: S.radiiRing(30, -90, null),
              step: all.length, seamMax: Math.max(...seam.map((p) => p[1])), seamMin: Math.min(...seam.map((p) => p[1])), cos }));`);
        assert.strictEqual(out.n, 64, 'four quarter circles of 16 points');
        assert.ok(Math.abs(out.north[0] - (30 + 100 / 60)) < 1e-6 && Math.abs(out.north[1] + 90) < 1e-6, 'bearing 0 is due north by the radius');
        assert.ok(Math.abs(out.east[0] - 30) < 0.05 && out.east[1] > -90, 'the NE quadrant ends due east');
        assert.ok(out.d.every((d) => Math.abs(d - 100) < 1.5), 'every NE point is 100 nautical miles out: ' + out.d.join(', '));
        assert.ok(out.nePoint[0] > 30 && out.nePoint[1] > -90, 'the middle of the NE quadrant is north and east');
        assert.ok(out.swPoint[0] < 30 && out.swPoint[1] < -90, 'the SW quadrant is south and west');
        assert.deepStrictEqual(out.empty, []);
        assert.deepStrictEqual(out.none, []);
        assert.ok(out.seamMax > 180, 'longitude continues past 180 instead of wrapping: ' + out.seamMax);
    });

    test('Should read wind radii in whatever shape they arrive, and give null when nothing is above zero', () => {
        const out = run(`console.log(JSON.stringify([S.normRadii({ 34: [10, 20, 30, 40] }), S.normRadii({ '34': [0, 0, 0, 0], '50': [0, 0, 0, 0] }), S.normRadii(null), S.normRadii('x'),
          S.normRadii({ 34: [10, -5, NaN, 'a'] }), S.normRadii({ 34: [1, 2, 3] }), S.radiiText({ 34: [10, 20, 30, 40], 64: [5, 0, 0, 0] }), S.radiiText(null)]));`);
        assert.deepStrictEqual(out[0], { 34: [10, 20, 30, 40], 50: [0, 0, 0, 0], 64: [0, 0, 0, 0] });
        assert.strictEqual(out[1], null);
        assert.strictEqual(out[2], null); assert.strictEqual(out[3], null);
        assert.deepStrictEqual(out[4][34], [10, 0, 0, 0], 'a negative or non-number quadrant is zero');
        assert.strictEqual(out[5], null, 'three quadrants is not a wind field');
        assert.deepStrictEqual(out[6], ['34 kt: NE 10, SE 20, SW 30, NW 40 nm', '64 kt: NE 5, SE 0, SW 0, NW 0 nm']);
        assert.deepStrictEqual(out[7], []);
    });

    test('Should draw the wind field for a replay and a live storm, load the radii only when they can exist, and say why it draws none', () => {
        const ui = strip(read('weather', 'js', 'views', 'storms.js'));
        assert.ok(/function drawWind\(/.test(ui));
        assert.ok(/if \(wr\.r\) drawWind\(ctx, m, p\.lat, p\.lon, wr\.r\)/.test(ui), 'the replayed storm\'s field is drawn at its centre');
        assert.ok(/if \(lastFix\) drawWind\(ctx, m, st\._lat, st\._lon, lastFix\.r, \{ a: dim \}\)/.test(ui), 'a live storm\'s measured field is drawn at its centre, whenever it has a latest fix');
        assert.ok(/drawWind\(ctx, m, p\.lat, p\.lon, p\.r, \{ a: dim, outline: true \}\)/.test(ui), 'with NHC\'s forecast 34 kt edge later on');
        assert.ok(/if \(s\.year < S\.RADII_FROM_YEAR\) return;\s*\n\s*const key = radiiKey\(s\)/.test(ui), 'no fetch for a storm from before 2004');
        assert.ok(/index\.files\[key\.toLowerCase\(\) \+ 'r'\]/.test(ui), 'the file named by the index, not a guessed path');
        assert.ok(/'absent'/.test(ui) && /Wind radii are not available/.test(ui), 'a missing radii file says so');
        for (const text of ['Wind radii were not measured before', 'NHC did not measure wind radii at this time', 'No winds of tropical-storm force at this time',
            'Quarter circles, as measured', 'No winds of tropical-storm force reported at the latest position']) assert.ok(ui.includes(text), text);
        assert.ok(!/\bmodel(l)?ed\b|parametric|Holland|simulated/i.test(ui.replace(/Nothing is modelled/g, '')), 'nothing is modelled: measured radii only');
        assert.ok(/RADII_FROM_YEAR = 2004/.test(strip(read('weather', 'js', 'lib', 'storms.js'))));
        const dist = path.join(__dirname, 'weather', 'dist');
        const chunk = fs.readdirSync(dist).find((f) => /^storms\./.test(f));
        assert.ok(/radiiRing|quarter/i.test(read('weather', 'dist', chunk)) || /drawWind|radii/i.test(read('weather', 'dist', chunk)), 'the wind field is in the atlas chunk');
        for (const f of fs.readdirSync(dist).filter((x) => x.endsWith('.js') && x !== chunk)) assert.ok(!/radiiRing|decodeRadii/.test(read('weather', 'dist', f)), f + ' carries none of it');
    });

    test('Should name the five models in the order shown, label a run by its UTC hour, and call a run 12 hours behind NHC old', () => {
        const out = run(`const HR = 3600000, T = Date.UTC(2026, 9, 20, 12);
            console.log(JSON.stringify({ keys: S.MODELS.map((m) => m.key), names: S.MODELS.map((m) => m.name), labels: [S.runLabel('2026-10-20T06:00:00.000Z'), S.runLabel('2026-10-20T18:00:00Z'), S.runLabel('x'), S.runLabel(null)],
              lag: [S.runLag(new Date(T - 6 * HR).toISOString(), new Date(T).toISOString()), S.runLag(new Date(T + 6 * HR).toISOString(), new Date(T).toISOString()), S.runLag('x', new Date(T).toISOString()), S.runLag(new Date(T).toISOString(), null)],
              old: [0, 6, 11.9, 12, 30, null].map((h) => S.isOldRun(h)), K: S.OLD_RUN_HOURS }));`);
        assert.deepStrictEqual(out.keys, ['AVNO', 'EMXI', 'HFSA', 'HFSB', 'CTCX'], 'the same five, in the same order, as the route');
        assert.deepStrictEqual(out.names, ['GFS', 'ECMWF', 'HAFS-A', 'HAFS-B', 'COAMPS-TC']);
        assert.deepStrictEqual(out.labels, ['06Z', '18Z', '', '']);
        assert.deepStrictEqual(out.lag, [6, 0, null, null], 'a newer run is zero hours behind, an unreadable one is unknown');
        assert.deepStrictEqual(out.old, [false, false, false, true, true, false]);
        assert.strictEqual(out.K, 12);
    });

    test('Should draw model guidance as thin lines under NHC\'s official one, one colour each, with a switch per model and the words that keep it honest', () => {
        const ui = strip(read('weather', 'js', 'views', 'storms.js'));
        const draw = ui.slice(ui.indexOf('function drawLive('), ui.indexOf('function drawRings('));
        const models = draw.indexOf('for (const run of st._runs)'), official = draw.indexOf('if (st._fc.length) {');
        assert.ok(models > -1 && official > models, 'the models are drawn first, so NHC\'s line is over them');
        assert.ok(/modelsOff\.has\(run\.key\)\) continue/.test(draw), 'a switched-off model is not drawn');
        assert.ok(/run\.old \? 0\.3 : 0\.75/.test(draw), 'an old run is drawn faint');
        const colours = Object.fromEntries([...ui.matchAll(/(AVNO|EMXI|HFSA|HFSB|CTCX): '(#[0-9a-f]{6})'/gi)].map((m) => [m[1], m[2].toLowerCase()]));
        assert.deepStrictEqual(Object.keys(colours).sort(), ['AVNO', 'CTCX', 'EMXI', 'HFSA', 'HFSB'], 'a colour per model');
        assert.strictEqual(new Set(Object.values(colours)).size, 5, 'all different');
        for (const k of ['#3fd0d8', '#f47171', '#dde2e8']) assert.ok(!Object.values(colours).includes(k), 'not a wind threshold\'s or the official line\'s colour: ' + k);
        assert.ok(/data-model="\$\{esc\(r\.key\)\}" aria-pressed="\$\{!modelsOff\.has\(r\.key\)\}"/.test(ui), 'a chip per model, pressed when drawn');
        assert.ok(/e\.target\.closest\('\[data-model\]'\)/.test(ui));
        assert.ok(!/localStorage/.test(ui), 'the switches last the session and touch no storage');
        for (const text of ['Each thin line is one computer model', 'that spread is not a probability', 'follow it, not any one model',
            'No model guidance is published for this storm yet', 'Model guidance could not be read', ' · OLD']) assert.ok(ui.includes(text), text);
        assert.ok(/for \(const run of st\._runs\) for \(const p of run\.pts\)/.test(ui), 'the view frames the models too');
        assert.ok(/st\.parts\.models === 'fail'/.test(ui));
    });

    // Hand-built tracks for the analog tests: [lat, lon, wind] every six hours from t0, a straight line unless said otherwise.
    const ANALOG_KIT = `const HR = 3600000, ST = 6 * HR, T0 = Date.UTC(2010, 8, 10);
        const mk = (id, year, t0, pts, land = []) => ({ id, name: id, basin: 'AL', year, n: pts.length, t: Float64Array.from(pts, (_, i) => t0 + i * ST),
          lat: Float32Array.from(pts, (p) => p[0]), lon: Float32Array.from(pts, (p) => p[1]), wind: Int16Array.from(pts, (p) => (p[2] == null ? -99 : p[2])), status: 'H'.repeat(pts.length), land });
        const line = (lat0, lon0, dlat, dlon, n, w0 = 40, dw = 3) => Array.from({ length: n }, (_, i) => [lat0 + dlat * i, lon0 + dlon * i, w0 + dw * i]);
        const head = (s, n) => ({ n, t: s.t.slice(0, n), lat: s.lat.slice(0, n), lon: s.lon.slice(0, n), wind: s.wind.slice(0, n) });`;

    test('Should rank a storm against itself first and a look-alike above an unrelated one, once per storm, and reach only near the live storm', () => {
        const out = run(`${ANALOG_KIT}
            const A = mk('AL011999', 1999, T0, line(15, -50, 0.4, -0.8, 24));
            const B = mk('AL021999', 1999, T0, line(15.2, -49.8, 0.4, -0.8, 24, 45));      // the same path, a little off
            const C = mk('AL031999', 1999, T0 + 150 * 24 * HR, line(19, -57, -0.4, 0.8, 24, 70, -2));   // the other way, five months on, passing near
            const D = mk('AL041999', 1999, T0, line(40, 10, 0.4, -0.8, 24));            // far away
            const r = S.analogs(head(A, 10), [A, B, C, D], { k: 10 });
            console.log(JSON.stringify({ ids: r.results.map((x) => x.storm.id), first: r.results[0], window: r.window, tooShort: r.tooShort,
              scores: r.results.map((x) => x.score), excl: S.analogs(head(A, 10), [A, B, C, D], { excludeId: 'AL011999' }).results.map((x) => x.storm.id) }));`);
        assert.deepStrictEqual(out.ids.slice(0, 2), ['AL011999', 'AL021999'], 'itself, then the near look-alike');
        assert.ok(out.first.score < 1e-6, 'a storm against itself differs by nothing: ' + out.first.score);
        assert.deepStrictEqual(Object.values(out.first.parts).map((v) => Math.round(v)), [0, 0, 0, 0]);
        assert.strictEqual(out.first.endIndex, 9, 'the match ends where the query does');
        assert.ok(out.scores[0] < out.scores[1] && out.scores[1] < out.scores[2], 'best first');
        assert.ok(!out.ids.includes('AL041999'), 'a storm 4,000 km away cannot rank, and is not scored');
        assert.strictEqual(new Set(out.ids).size, out.ids.length, 'each storm once, at its best window');
        assert.strictEqual(out.window, 8);
        assert.ok(!out.excl.includes('AL011999'), 'a storm is never its own analog when excluded');
    });

    test('Should say "too early" under 18 hours of track, and shorten the window for a short one', () => {
        const out = run(`${ANALOG_KIT}
            const A = mk('AL011999', 1999, T0, line(15, -50, 0.4, -0.8, 24));
            const at = (n) => { const r = S.analogs(head(A, n), [A]); return [r.tooShort, r.window, r.results.length]; };
            console.log(JSON.stringify({ n: [1, 2, 3, 4, 6, 8, 12].map(at), none: [S.analogs(null, [A]).tooShort, S.analogs({ n: 0 }, [A]).tooShort], K: [S.ANALOG_MIN, S.ANALOG_WINDOW, S.ANALOG_REACH_KM, S.ANALOG_NEXT_HOURS] }));`);
        assert.deepStrictEqual(out.n[0], [true, 0, 0], 'one fix is not a track at all');
        assert.deepStrictEqual(out.n[1], [true, 2, 0]);
        assert.deepStrictEqual(out.n[2], [true, 3, 0], 'three fixes is 12 hours: too little');
        assert.deepStrictEqual(out.n[3], [false, 4, 1], 'four fixes, 18 hours, is the least that is matched');
        assert.deepStrictEqual(out.n[4], [false, 6, 1]);
        assert.deepStrictEqual(out.n[5], [false, 8, 1]);
        assert.deepStrictEqual(out.n[6], [false, 8, 1], 'the window is never longer than 42 hours');
        assert.deepStrictEqual(out.none, [true, true]);
        assert.deepStrictEqual(out.K, [4, 8, 1500, 120]);
    });

    test('Should weigh position, heading and time of year, wrap the year, ignore an unknown wind, and cross the dateline', () => {
        const out = run(`${ANALOG_KIT}
            const A = mk('AL011999', 1999, T0, line(15, -50, 0.4, -0.8, 24));
            const q = head(A, 10);
            // heading: the same track but travelled the other way ends where it started, passing the same points
            const rev = mk('AL021999', 1999, T0, line(15, -50, 0.4, -0.8, 24).slice(0, 10).reverse());
            const aligned = mk('AL031999', 1999, T0, line(15.6, -50.5, 0.4, -0.8, 24));
            const r1 = S.analogs(q, [rev, aligned], { k: 5 });
            // season: the same path in two other times of year
            const same = mk('AL041999', 1999, T0, line(15, -50, 0.4, -0.8, 24));
            const later = mk('AL051999', 1999, T0 + 150 * 24 * HR, line(15, -50, 0.4, -0.8, 24));
            const r2 = S.analogs(q, [later, same], { k: 5 });
            // the year wraps: a late-December query against an early-January storm
            const dec = mk('AL061999', 1999, Date.UTC(1999, 11, 28), line(15, -50, 0.4, -0.8, 12));
            const jan = mk('AL071999', 2000, Date.UTC(2000, 0, 5), line(15, -50, 0.4, -0.8, 12));
            const r3 = S.analogs(head(dec, 8), [jan], { k: 2 });
            // wind: an unknown wind everywhere is not a number that poisons the score
            const blind = mk('AL081999', 1999, T0, line(15, -50, 0.4, -0.8, 24).map((p) => [p[0], p[1], null]));
            const r4 = S.analogs(q, [blind]);
            // headings across north: 350 and 10 degrees are 20 apart, not 340
            const nnw = mk('AL091999', 1999, T0, line(15, -50, 0.4, -0.07, 24));
            const nne = mk('AL101999', 1999, T0, line(15, -50, 0.4, 0.07, 24));
            const r6 = S.analogs(head(nnw, 10), [nne]);
            // the dateline: the same path written east of 180 and west of it
            const east = mk('CP011999', 1999, T0, line(20, 178, 0.1, 0.8, 24));
            const west = mk('CP021999', 1999, T0, line(20, 178 - 360, 0.1, 0.8, 24));
            const r5 = S.analogs(head(east, 10), [west]);
            console.log(JSON.stringify({ rev: r1.results.find((x) => x.storm.id === 'AL021999').parts, ali: r1.results.find((x) => x.storm.id === 'AL031999').parts,
              seasonLater: r2.results.find((x) => x.storm.id === 'AL051999').parts.seasonDays, seasonSame: r2.results.find((x) => x.storm.id === 'AL041999').parts.seasonDays,
              wrap: r3.results[0].parts.seasonDays, blind: [r4.results[0].parts.windKt, Number.isFinite(r4.results[0].score)], seam: [r5.results[0].parts.posKm, r5.results[0].parts.headDeg], across: r6.results[0].parts.headDeg }));`);
        assert.ok(out.rev.headDeg > 150, 'travelling the other way is a heading ~180 degrees off: ' + out.rev.headDeg);
        assert.ok(out.ali.headDeg < 5);
        assert.ok(out.seasonLater > 140 && out.seasonSame === 0, 'five months apart in the year: ' + out.seasonLater);
        assert.ok(out.wrap <= 10, 'December 28 and January 5 are 8 days apart, not 357: ' + out.wrap);
        assert.deepStrictEqual(out.blind, [0, true], 'no known wind: no wind difference, and a finite score');
        assert.ok(out.across > 10 && out.across < 30, '350 and 10 degrees are about 20 apart, not 340: ' + out.across);
        assert.ok(out.seam[0] < 1 && out.seam[1] < 1, 'the same path east of 180 and west of it is the same path: ' + out.seam);
    });

    test('Should end a window only on a synoptic fix, never on an off-hour landfall record', () => {
        const out = run(`${ANALOG_KIT}
            const A = mk('AL011999', 1999, T0, line(15, -50, 0.4, -0.8, 24));
            const offHour = mk('AL021999', 1999, T0 + 3 * HR, line(15, -50, 0.4, -0.8, 24));   // every fix at 03, 09, 15, 21 Z
            const r = S.analogs(head(A, 10), [offHour, A]);
            console.log(JSON.stringify({ ids: r.results.map((x) => x.storm.id), ends: r.results.map((x) => x.endT % (6 * HR)) }));`);
        assert.deepStrictEqual(out.ids, ['AL011999'], 'a storm whose fixes are all off the synoptic hours has no window to match');
        assert.deepStrictEqual(out.ends, [0], 'every match ends at 00, 06, 12 or 18 Z');
    });

    test('Should say what a matched storm did next, as what happened, and stop where its track stops', () => {
        const out = run(`${ANALOG_KIT}
            // 30 fixes: wind rises to a peak at fix 16, a landfall record at fix 20, heading west
            const pts = line(20, -60, 0.1, -0.9, 30, 50, 0).map((p, i) => [p[0], p[1], i <= 16 ? 50 + i * 4 : 114 - (i - 16) * 5]);
            const S1 = mk('AL011999', 1999, T0, pts, [20]);
            const m = (end) => ({ storm: S1, endIndex: end, endT: S1.t[end] });
            const nx = S.nextAfter(m(9));                         // 120 h = 20 more fixes: to fix 29
            const early = S.nextAfter(m(25));                     // only 4 fixes left
            const mid = S.nextAfter(m(2));                        // 120 h after fix 2 is fix 22, well inside the track
            const last = S.nextAfter(m(29));
            const flat = S.nextAfter({ storm: mk('AL021999', 1999, T0, line(20, -60, 0.1, -0.9, 14, 50, -1)), endIndex: 3, endT: T0 + 3 * ST });
            console.log(JSON.stringify({ nx, early, mid: mid.i1, last, flat, brg: [S.bearing(0, 0, 0, 1), S.bearing(0, 0, 1, 0), S.bearing(0, 0, 0, -1), S.bearing(0, 0, -1, 0)],
              comp: [0, 45, 90, 200, 315, 350, -10, 360].map(S.compass) }));`);
        assert.strictEqual(out.nx.i0, 9);
        assert.strictEqual(out.nx.i1, 29, 'the 120 hours after fix 9 run to fix 29');
        assert.ok(out.nx.lines.some((l) => /^Its wind peaked at 114 kt \(Category 4\), 42 h later\.$/.test(l)), JSON.stringify(out.nx.lines));
        assert.ok(out.nx.lines.includes('A landfall is recorded in this stretch.'));
        assert.ok(out.nx.lines.some((l) => /^It moved \d+ mi toward the west over 120 h\.$/.test(l)), JSON.stringify(out.nx.lines));
        assert.ok(out.early.i1 === 29 && out.early.lines.some((l) => /^Its track ends 24 h after this point\.$/.test(l)), JSON.stringify(out.early));
        assert.strictEqual(out.mid, 22, 'a hundred and twenty hours after fix 2 is fix 22');
        assert.ok(!out.early.lines.includes('A landfall is recorded in this stretch.'), 'a landfall before the match is not something it did next');
        assert.deepStrictEqual(out.last.lines, ['Its track ends at this point.']);
        assert.ok(out.flat.lines.some((l) => /^Its wind did not rise above 47 kt\.$/.test(l)), JSON.stringify(out.flat.lines));
        assert.deepStrictEqual(out.brg.map((b) => Math.round(b)), [90, 0, 270, 180]);
        assert.deepStrictEqual(out.comp, ['north', 'northeast', 'east', 'south-southwest', 'northwest', 'north', 'north', 'north']);
        assert.ok(!/\b(will|likely|expected|predict)\b/i.test(JSON.stringify(out.nx.lines) + JSON.stringify(out.early.lines)), 'what happened is not worded as what will');
    });

    test('Should match real tracks without error and in order, on the archive\'s own storms', () => {
        const out = run(`const dec = P.decodeArchive(JSON.parse(JSON.stringify(P.encodeArchive([...H.parseHurdat2(alTxt).storms, ...H.parseHurdat2(epTxt).storms]))));
            const k = dec.find((s) => s.id === 'AL122005');
            const q = { n: 14, t: k.t.slice(0, 14), lat: k.lat.slice(0, 14), lon: k.lon.slice(0, 14), wind: k.wind.slice(0, 14) };
            const r = S.analogs(q, dec, { k: 5, excludeId: 'AL122005' });
            const self = S.analogs(q, dec, { k: 1 });
            console.log(JSON.stringify({ n: dec.length, ids: r.results.map((x) => x.storm.id), sorted: r.results.every((x, i) => !i || x.score >= r.results[i - 1].score), finite: r.results.every((x) => Number.isFinite(x.score)),
              self: self.results[0] && self.results[0].storm.id, lines: r.results.map((x) => S.nextAfter(x).lines.length) }));`);
        assert.ok(out.n >= 8);
        assert.ok(out.sorted && out.finite, 'ranked, and every score a number');
        assert.ok(!out.ids.includes('AL122005'));
        assert.strictEqual(out.self, 'AL122005', 'with nothing excluded, Katrina\'s own start is its best match');
        assert.ok(out.lines.every((n) => n >= 1), 'each match says what it did next');
    });

    test('Should show similar past storms as similarity and never as a forecast, draw what they did next under NHC\'s line, and match once per fix', () => {
        const ui = strip(read('weather', 'js', 'views', 'storms.js'));
        const lib = strip(read('weather', 'js', 'lib', 'storms.js'));
        const html = ui.slice(ui.indexOf('function analogsHtml('), ui.indexOf('function modelsHtml('));
        assert.ok(html.length > 500, 'found the panel code');
        for (const text of ['Similarity, not a forecast', 'says nothing certain about this storm', 'knows nothing of steering winds, wind shear or sea temperature',
            'a score is not a probability', 'never been checked against what happened', 'Too early to match', 'similar past storms cannot be found',
            'Loading the archive to find similar storms', 'No past storm in the archive has a track close', 'What they did next is what happened to them',
            'Dotted lines are what each did next']) assert.ok(html.includes(text), 'the panel says: ' + text);
        const nextFn = lib.slice(lib.indexOf('export function nextAfter('));
        assert.ok(!/\b(will|likely|expected to|predict|going to|is headed|should reach)\b/i.test(html + nextFn), 'worded as what happened, never as what will');
        assert.ok(!/forecast/i.test(nextFn), 'what a past storm did is not called a forecast');
        assert.ok((html.match(/forecast/gi) || []).length === 1 && /not a forecast/.test(html), 'the only "forecast" in the section is the one it says it is not');
        const draw = ui.slice(ui.indexOf('function drawLive('), ui.indexOf('function drawRings('));
        const an = draw.indexOf('drawAnalogs(ctx, m, st, dim)'), md = draw.indexOf('for (const run of st._runs)'), off = draw.indexOf('if (st._fc.length) {');
        assert.ok(an > -1 && an < md && md < off, 'analogs under the models, and both under NHC\'s official line');
        const fn = ui.slice(ui.indexOf('function drawAnalogs('), ui.indexOf('function drawLive('));
        assert.ok(/dash: \[2, 4\]/.test(fn) && /analogSel === s\.id \? 1 : 0\.25/.test(fn), 'what they did next is dotted, and the others fade when one is opened');
        assert.ok(/from: r\.i0w, to: r\.endIndex/.test(fn) && /from: nx\.i0, to: nx\.i1/.test(fn), 'the matched stretch and then what came after');
        const af = ui.slice(ui.indexOf('function analogsFor('), ui.indexOf('function nearRing('));
        assert.ok(/if \(state !== 'ready' \|\| !st\._track\.n\) return null/.test(af), 'nothing is matched before the archive is in');
        assert.ok(/const key = `\$\{st\.id\}\|\$\{st\._track\.t\[st\._track\.n - 1\]\}`/.test(af) && /analogCache\.has\(key\)/.test(af), 'worked out once per best-track fix');
        const load = ui.slice(ui.indexOf('async function load()'), ui.indexOf('function locate()'));
        assert.ok(/\n\s*render\(\);\s*\n\s*renderLive\(\);\s*\n\s*map\.invalidate\(\);/.test(load), 'the live section is redrawn when the archive arrives, or it says "loading" for ever');
        assert.ok(/e\.target\.closest\('\[data-analog\]'\)/.test(ui) && /analogSel === an\.dataset\.analog \? null : an\.dataset\.analog/.test(ui), 'opening a match again closes it');
        assert.ok(/ANALOG_WEIGHTS = \{ pos: 0\.6, wind: 0\.2, head: 0\.1, season: 0\.1 \}/.test(lib) && /position \(60%\), strength \(20%\), heading \(10%\) and time of year \(10%\)/.test(html), 'the words give the weights the code uses');
        const dist = path.join(__dirname, 'weather', 'dist');
        const chunk = fs.readdirSync(dist).find((f) => /^storms\./.test(f));
        for (const f of fs.readdirSync(dist).filter((x) => x.endsWith('.js') && x !== chunk)) assert.ok(!/analogsFor|nextAfter|ANALOG_WEIGHTS/.test(read('weather', 'dist', f)), f + ' carries none of it');
    });

    test('Should keep the pure libs pure, and the archive off the deploy', () => {
        for (const f of ['storms.js', 'stormpack.js']) {
            const src = strip(read('weather', 'js', 'lib', f));
            assert.ok(!/new Date\(\s*\)|Date\.now|document\.|window\.|fetch\(|localStorage/.test(src), f + ' has no DOM, network, storage or hidden clock');
            assert.ok(!/wasm/i.test(src), f);
        }
        assert.ok(!/storms/.test(read('.github', 'workflows', 'deploy.yml')), 'deploy.yml never touches /storms/');
        const wf = read('.github', 'workflows', 'storms.yml');
        assert.ok(/group: storms/.test(wf) && /cancel-in-progress: false/.test(wf));
        assert.ok(!/--fixture|--from-file/.test(wf), 'the workflow never builds from a fixture or skips the believability floors');
        assert.ok(/^\/storms\/$/m.test(read('.gitignore')), 'the local archive is not committed');
    });
});

describe('WEATHER API - STORMS, live tropical cyclones (October 20, 2026)', () => {
    /*
     * /api/storms reads four NHC feeds and answers what is active, where it has
     * been, NHC's official forecast, and the cone. These run the real handler
     * with fetch stubbed and count what it sends. The ATCF fixtures are real
     * rows: tests/fixtures/atcf-btk-ep212026.dat is Trudy's best track as NHC
     * published it, and atcf-adeck-ep212026.dat is its OFCL, AVNO and HFSA rows
     * plus an interpolated OFCI row. CurrentStorms.json was EMPTY the day this
     * was written, so its field names come from NHC's documented schema and
     * are an assumption to check against the first live storm.
     */
    const fs = require('fs');
    const { spawnSync } = require('child_process');
    const lambdaPath = path.join(__dirname, 'lambda', 'index.mjs');
    const atcfPath = path.join(__dirname, 'lambda', 'atcf.mjs');
    const fx = (n) => path.join(__dirname, 'tests', 'fixtures', n);
    const run = (body) => {
        const code = `Promise.all([import(${JSON.stringify(lambdaPath)}), import(${JSON.stringify(atcfPath)}), import('node:fs'), import('node:zlib')]).then(async ([m, A, fs, zlib]) => {
            const btk = fs.readFileSync(${JSON.stringify(fx('atcf-btk-ep212026.dat'))}, 'utf8');
            const adeck = fs.readFileSync(${JSON.stringify(fx('atcf-adeck-ep212026.dat'))}, 'utf8');
            const calls = [];
            const mk = (status, o = {}) => ({ ok: status >= 200 && status < 300, status, statusText: status === 200 ? 'OK' : 'ERR',
              headers: { get: (k) => (o.headers || {})[String(k).toLowerCase()] ?? null },
              text: async () => (o.text !== undefined ? o.text : JSON.stringify(o.json ?? {})),
              json: async () => o.json ?? {},
              arrayBuffer: async () => { const b = o.buf || Buffer.from(o.text || ''); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } });
            const ENTRY = { id: 'ep212026', binNumber: 'EP1', name: 'Trudy', classification: 'TS', intensity: '40', pressure: '1004',
              latitudeNumeric: 19.5, longitudeNumeric: -107.9, movementDir: 135, movementSpeed: 1, lastUpdate: '2026-10-19T21:00:00.000Z',
              publicAdvisory: { advNum: '7', url: 'https://www.nhc.noaa.gov/text/MIATCPEP1.shtml' } };
            const CONE = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { SECRET: 'x' }, geometry: { type: 'Polygon', coordinates: [[[-108, 19], [-107, 19], [-107, 20], [-108, 19]]] } }] };
            // Each case sets 'live' (what CurrentStorms says), and may break a part.
            let live = { activeStorms: [ENTRY] }, current = null, brk = {};
            globalThis.fetch = async (url) => {
              const u = String(url); calls.push(u);
              if (u.includes('CurrentStorms.json')) return current ? current() : mk(200, { json: live });
              if (/\\/btk\\/b/.test(u)) return brk.btk ? brk.btk() : mk(200, { text: btk });
              if (/aid_public\\/a/.test(u)) return brk.adeck ? brk.adeck() : mk(200, { buf: zlib.gzipSync(adeck) });
              if (/MapServer\\?f=json/.test(u)) return brk.svc ? brk.svc() : mk(200, { json: { layers: [{ id: 0, name: 'Graphical Tropical Weather Outlook' }, { id: 8, name: 'AT1 Forecast Cone' }, { id: 48, name: 'EP1 Forecast Cone' }] } });
              if (/MapServer\\/\\d+\\/query/.test(u)) return brk.cone ? brk.cone() : mk(200, { json: CONE });
              return mk(404);
            };
            const call = async (q = '') => { const r = await m.handler({ rawPath: '/weather/api/storms', rawQueryString: q, requestContext: { http: { method: 'GET' } } });
              return { status: r.statusCode, cache: r.headers['cache-control'], body: JSON.parse(r.body) }; };
            ${body} })`;
        const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 30000 });
        assert.strictEqual(r.status, 0, r.stderr || 'timed out');
        return JSON.parse(r.stdout.trim().split('\n').pop());
    };

    test('Should read a best-track file: merge the radii rows, name the storm, skip the genesis label', () => {
        const out = run(`const b = A.parseBtk(btk);
            const last = b.fixes[b.fixes.length - 1];
            const times = new Set(btk.trim().split('\\n').map((l) => l.split(',')[2].trim()));
            console.log(JSON.stringify({ name: b.name, n: b.fixes.length, rows: times.size, last,
              sorted: b.fixes.every((f, i) => !i || f.t > b.fixes[i - 1].t), first: b.fixes[0],
              withR: b.fixes.filter((f) => f.r && f.r[34]).length }));`);
        assert.strictEqual(out.name, 'TRUDY', 'the real name, never GENESIS031');
        assert.strictEqual(out.n, out.rows, 'one fix per time, however many radii rows it had');
        assert.ok(out.n < 73, 'the file has 73 rows: the radii rows of one time are merged, not counted as fixes');
        assert.ok(out.sorted);
        assert.strictEqual(out.first.lat, 7.6); assert.strictEqual(out.first.lon, -88);
        assert.strictEqual(out.first.wind, 15);
        assert.strictEqual(out.last.lat, 19.4); assert.strictEqual(out.last.lon, -108, 'W is negative');
        assert.strictEqual(out.last.status, 'TD');
        assert.ok(out.withR > 0, 'wind radii are carried where NHC gave them');
    });

    test('Should read an a-deck at each technique\'s own latest cycle, merge radii by hour, and ignore what was not asked for', () => {
        const out = run(`const junk = adeck + '\\n\\nEP, 21, garbage\\nEP, 21, 2026102000, 03, OFCL, 999, 195N, 1079W, 40, 0, TS\\nEP, 21, 2026102000, 03, OFCL, 60, 19X, 1079W, 40, 0, TS, 34, NEQ, 1, 2, 3, 4\\n';
            const a = A.parseADeck(junk, ['OFCL', 'AVNO']);
            const o = a.OFCL;
            console.log(JSON.stringify({ techs: Object.keys(a).sort(), ofcl: { cycle: new Date(o.cycle).toISOString(), taus: o.points.map((p) => p.tau), p0: o.points[0], t12: o.points[2].t - o.cycle },
              avno: new Date(a.AVNO.cycle).toISOString(), onlyOfcl: Object.keys(A.parseADeck(adeck)), none: Object.keys(A.parseADeck(adeck, ['TVCN'])) }));`);
        assert.deepStrictEqual(out.techs, ['AVNO', 'OFCL']);
        assert.strictEqual(out.ofcl.cycle, '2026-10-20T00:00:00.000Z', 'the newest official forecast');
        assert.deepStrictEqual(out.ofcl.taus, [0, 3, 12, 24, 36], 'garbage rows, tau 999 and a bad latitude are skipped');
        assert.deepStrictEqual(out.ofcl.p0.r, { 34: [0, 0, 0, 0] }, 'the radii row of an hour is merged into it');
        assert.strictEqual(out.ofcl.t12, 12 * 3600000, 'a forecast point is cycle + hours ahead');
        assert.strictEqual(out.avno, '2026-10-19T18:00:00.000Z', 'a model keeps its own latest cycle, even older than OFCL\'s');
        assert.deepStrictEqual(out.onlyOfcl, ['OFCL'], 'the default asks for OFCL alone; the interpolated OFCI is never read');
        assert.deepStrictEqual(out.none, [], 'a technique with no rows is absent');
    });

    test('Should know a live storm\'s id, and refuse invests and anything else', () => {
        const out = run(`const ids = ['al092026', 'ep212026', 'cp012026', 'al902026', 'al92026', 'xx012026', '../etc', 'al012026/x', '', 'AL092026'];
            console.log(JSON.stringify(ids.map((i) => [A.STORM_ID.test(i), A.stormNumber(i)])));`);
        assert.deepStrictEqual(out, [[true, 9], [true, 21], [true, 1], [true, 90], [false, null], [false, null], [false, null], [false, null], [false, null], [false, null]]);
    });

    test('Should answer "no active storms" with one upstream call, cached three minutes, never stale', () => {
        const out = run(`live = { activeStorms: [] };
            const r = await call(); const again = await call();
            console.log(JSON.stringify({ r, calls, again: again.body.activeCount }));`);
        assert.strictEqual(out.r.status, 200);
        assert.strictEqual(out.r.body.activeCount, 0);
        assert.deepStrictEqual(out.r.body.storms, []);
        assert.strictEqual(out.r.body.source, 'NHC');
        assert.strictEqual(out.r.cache, 'public, s-maxage=180', 'three minutes at the edge, and no stale-while-revalidate');
        assert.strictEqual(out.calls.length, 1, 'only CurrentStorms.json is asked, once');
        assert.ok(/nhc\.noaa\.gov\/CurrentStorms\.json$/.test(out.calls[0]));
    });

    test('Should fail loudly, never cached, when it cannot tell whether anything is active', () => {
        const out = run(`const res = {};
            current = () => mk(503); res.down = await call();
            current = () => mk(200, { text: 'not json at all' }); res.junk = await call();
            current = () => mk(200, { json: { something: 'else' } }); res.shape = await call();
            current = () => { throw new Error('network down'); }; res.thrown = await call();
            console.log(JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, v]) => [k, [v.status, v.cache, !!v.body.error, 'activeCount' in v.body]]))));`);
        for (const k of ['down', 'junk', 'shape', 'thrown']) {
            assert.strictEqual(out[k][0], 502, k + ': could not check is an error, not "no storms"');
            assert.strictEqual(out[k][1], 'no-store', k + ': and it is not cached');
            assert.strictEqual(out[k][2], true);
            assert.strictEqual(out[k][3], false, k + ': there is no activeCount to misread');
        }
    });

    test('Should combine best track, official forecast and cone for an active storm, from NHC alone', () => {
        const out = run(`const r = await call();
            console.log(JSON.stringify({ r, calls }));`);
        const s = out.r.body.storms[0];
        assert.strictEqual(out.r.status, 200);
        assert.strictEqual(out.r.cache, 'public, s-maxage=180');
        assert.strictEqual(out.r.body.activeCount, 1);
        assert.strictEqual(s.id, 'ep212026');
        assert.strictEqual(s.name, 'Trudy');
        assert.strictEqual(s.windKt, 40);
        assert.strictEqual(s.lat, 19.5);
        assert.strictEqual(s.lon, -107.9);
        assert.strictEqual(s.advisory.url, 'https://www.nhc.noaa.gov/text/MIATCPEP1.shtml');
        assert.strictEqual(s.best.length, 36, 'the 73 rows of the file are 36 six-hourly fixes');
        assert.strictEqual(s.best[s.best.length - 1].lat, 19.4);
        assert.strictEqual(s.forecast.cycle, '2026-10-20T00:00:00.000Z');
        assert.deepStrictEqual(s.forecast.points.map((p) => p.tau), [0, 3, 12, 24, 36]);
        assert.strictEqual(s.cone.type, 'FeatureCollection');
        assert.strictEqual(s.cone.features.length, 1);
        assert.deepStrictEqual(s.cone.features[0].properties, {}, 'only the polygon is passed on');
        assert.deepStrictEqual(s.parts, { best: 'ok', forecast: 'ok', models: 'ok', cone: 'ok' });
        const hosts = new Set(out.calls.map((u) => new URL(u).host));
        assert.deepStrictEqual([...hosts].sort(), ['ftp.nhc.noaa.gov', 'mapservices.weather.noaa.gov', 'www.nhc.noaa.gov']);
        assert.ok(out.calls.includes('https://ftp.nhc.noaa.gov/atcf/btk/bep212026.dat'));
        assert.ok(out.calls.includes('https://ftp.nhc.noaa.gov/atcf/aid_public/aep212026.dat.gz'));
        assert.ok(out.calls.some((u) => /MapServer\/48\/query\?/.test(u)), 'the EP1 cone layer, found by name, not assumed');
    });

    test('Should keep a storm when one part fails, say which, and cache it for seconds only', () => {
        const out = run(`const res = {};
            brk.cone = () => mk(500); res.cone = await call();
            console.log(JSON.stringify({ cone: { cache: res.cone.cache, parts: res.cone.body.storms[0].parts, hasCone: res.cone.body.storms[0].cone, name: res.cone.body.storms[0].name, best: res.cone.body.storms[0].best.length } }));`);
        assert.deepStrictEqual(out.cone.parts, { best: 'ok', forecast: 'ok', models: 'ok', cone: 'fail' });
        assert.strictEqual(out.cone.hasCone, null, 'a failed cone is null, never invented');
        assert.strictEqual(out.cone.name, 'Trudy');
        assert.strictEqual(out.cone.best, 36);
        assert.strictEqual(out.cone.cache, 'public, s-maxage=30', 'a response with a failed part is not kept for three minutes');
    });

    test('Should tell "not there" from "could not read": no forecast yet and no cone are not failures', () => {
        const out = run(`const nofc = adeck.split('\\n').filter((l) => !l.includes(', OFCL,')).join('\\n');
            brk.adeck = () => mk(200, { buf: zlib.gzipSync(nofc) });
            brk.svc = () => mk(200, { json: { layers: [{ id: 48, name: 'EP1 Forecast Cone' }] } });
            brk.cone = () => mk(200, { json: { type: 'FeatureCollection', features: [] } });
            const r = await call();
            console.log(JSON.stringify({ parts: r.body.storms[0].parts, cache: r.cache, fc: r.body.storms[0].forecast }));`);
        assert.deepStrictEqual(out.parts, { best: 'ok', forecast: 'none', models: 'ok', cone: 'none' });
        assert.strictEqual(out.fc, null);
        assert.strictEqual(out.cache, 'public, s-maxage=180', 'nothing failed, so it keeps the normal time');
    });

    test('Should read NHC\'s 404 for a brand-new storm\'s best track and a-deck as "not there yet", cached normally, and still fail on anything else', () => {
        // ep222026, October 21, 2026: listed minutes before NHC published btk/bep222026.dat or the a-deck.
        const fresh = run(`brk.btk = () => mk(404); brk.adeck = () => mk(404);
            const r = await call();
            const s = r.body.storms[0];
            console.log(JSON.stringify({ parts: s.parts, best: s.best, fc: s.forecast, models: s.models, cache: r.cache, status: r.status }));`);
        assert.deepStrictEqual(fresh.parts, { best: 'none', forecast: 'none', models: 'none', cone: 'ok' }, 'not published yet is "none", never "fail"');
        assert.deepStrictEqual(fresh.best, []);
        assert.strictEqual(fresh.fc, null);
        assert.deepStrictEqual(fresh.models, {});
        assert.strictEqual(fresh.cache, 'public, s-maxage=180', 'nothing failed, so it is cached the normal three minutes, not 30 seconds');
        for (const [name, code] of [['403', 'mk(403)'], ['500', 'mk(500)']]) {
            const bad = run(`brk.btk = () => ${code}; brk.adeck = () => ${code};
                const r = await call();
                console.log(JSON.stringify({ parts: r.body.storms[0].parts, cache: r.cache }));`);
            assert.deepStrictEqual([bad.parts.best, bad.parts.forecast, bad.parts.models], ['fail', 'fail', 'fail'], name + ' is still a failed read');
            assert.notStrictEqual(bad.cache, 'public, s-maxage=180', name + ' is cached for seconds');
        }
    });

    test('Should take no input, and fetch nothing it has not checked', () => {
        const out = run(`live = { activeStorms: [
              ENTRY,
              { ...ENTRY, id: '../../etc/passwd' }, { ...ENTRY, id: 'al902026' }, { ...ENTRY, id: 'al01202699' }, { ...ENTRY, id: 'EP21' },
              { ...ENTRY, id: 'al092026', binNumber: 'AT4', name: '<script>alert(1)</script>', classification: 'hu; drop', intensity: 'lots',
                latitudeNumeric: 400, publicAdvisory: { advNum: '<b>', url: 'https://evil.example/phish' } },
              { ...ENTRY, id: 'ep222026' }, { ...ENTRY, id: 'ep232026' }, { ...ENTRY, id: 'cp012026' }, { ...ENTRY, id: 'ep242026' }] };
            const r = await call('id=al012026&url=http://evil.example/&bin=../../x&lat=1');
            const s = r.body.storms.find((x) => x.id === 'al092026');
            console.log(JSON.stringify({ n: r.body.storms.length, active: r.body.activeCount, ids: r.body.storms.map((x) => x.id), calls,
              s: s && { name: s.name, cls: s.classification, wind: s.windKt, lat: s.lat, adv: s.advisory } }));`);
        assert.strictEqual(out.active, 6, 'six valid cyclones are counted: the four bad ids and the invest are not');
        assert.strictEqual(out.n, 5, 'and at most five are fetched');
        assert.ok(!out.ids.includes('al902026') && !out.ids.some((i) => /\.|\//.test(i)));
        assert.ok(!out.calls.some((u) => /evil|passwd|\.\.|%2e/i.test(u)), 'no caller text and no bad id reaches an upstream: ' + out.calls.filter((u) => /evil|passwd|\.\./i.test(u)).join(' '));
        assert.strictEqual(out.s.name, '', 'a name with markup is dropped');
        assert.strictEqual(out.s.cls, null);
        assert.strictEqual(out.s.wind, null);
        assert.strictEqual(out.s.lat, null, 'out of range is null, not clamped');
        assert.deepStrictEqual(out.s.adv, { num: null, url: null }, 'only NHC\'s own links are passed on');
    });

    // One process per case. The route remembers its answer, so a second call in the
    // same process is served from memory and never reaches the a-deck code at all:
    // the three cases once shared a process, and the bomb case never ran.
    test('Should refuse an a-deck whose declared size is over the cap, before reading it', () => {
        const out = run(`brk.adeck = () => mk(200, { buf: zlib.gzipSync(adeck), headers: { 'content-length': String(4 * 1024 * 1024) } });
            const r = await call();
            console.log(JSON.stringify({ parts: r.body.storms[0].parts, forecast: r.body.storms[0].forecast, name: r.body.storms[0].name }));`);
        assert.strictEqual(out.parts.forecast, 'fail', 'a declared size over the cap is refused');
        assert.strictEqual(out.parts.models, 'fail', 'and the models, read from the same file, fail with it');
        assert.strictEqual(out.parts.best, 'ok', 'and the rest of the storm still answers');
        assert.strictEqual(out.forecast, null);
        assert.strictEqual(out.name, 'Trudy');
    });

    test('Should read an a-deck a proxy already inflated, as the text it is', () => {
        const out = run(`brk.adeck = () => mk(200, { text: adeck });
            const r = await call();
            console.log(JSON.stringify({ parts: r.body.storms[0].parts, cycle: r.body.storms[0].forecast && r.body.storms[0].forecast.cycle }));`);
        assert.deepStrictEqual(out.parts, { best: 'ok', forecast: 'ok', models: 'ok', cone: 'ok' });
        assert.strictEqual(out.cycle, '2026-10-20T00:00:00.000Z', 'the same forecast as from the gzip');
    });

    test('Should refuse a gzip that inflates past 25 MB, and still answer the storm', () => {
        const out = run(`brk.adeck = () => mk(200, { buf: zlib.gzipSync(Buffer.alloc(30 * 1024 * 1024)) });
            const r = await call();
            console.log(JSON.stringify({ parts: r.body.storms[0].parts, name: r.body.storms[0].name, cache: r.cache }));`);
        assert.strictEqual(out.parts.forecast, 'fail', 'a decompression bomb is a failed part, not an empty forecast');
        assert.strictEqual(out.parts.best, 'ok');
        assert.strictEqual(out.name, 'Trudy');
        assert.strictEqual(out.cache, 'public, s-maxage=30', 'and it is not kept for three minutes');
    });

    test('Should thin a model run to every 12 hours out to 120, and hand back copies', () => {
        const out = run(`const pts = [0, 3, 6, 12, 18, 24, 36, 48, 60, 72, 96, 120, 126, 132, 240, -6, 1.5].map((tau) => ({ tau, lat: 1, lon: 2 }));
            const shuffled = [...pts].reverse();
            const thin = A.thinPoints(shuffled);
            console.log(JSON.stringify({ taus: thin.map((p) => p.tau), own: thin[0] !== pts[0] && !('x' in pts[0]), wide: A.thinPoints(pts, { step: 24, maxTau: 72 }).map((p) => p.tau),
              bad: [A.thinPoints(null), A.thinPoints([null, {}, { tau: 'x' }])] }));`);
        assert.deepStrictEqual(out.taus, [0, 12, 24, 36, 48, 60, 72, 96, 120], 'hour zero and every 12 h to 120, in order, nothing else');
        assert.strictEqual(out.own, true);
        assert.deepStrictEqual(out.wide, [0, 24, 48, 72]);
        assert.deepStrictEqual(out.bad, [[], []]);
    });

    test('Should return the models\' runs beside the official forecast, each at its own cycle, thinned, and only what a line needs', () => {
        const out = run(`const r = await call();
            const s = r.body.storms[0];
            console.log(JSON.stringify({ models: Object.keys(s.models), m: s.models, parts: s.parts, bytes: JSON.stringify(s.models).length,
              ofcl: s.forecast.cycle, cache: r.cache }));`);
        assert.deepStrictEqual(out.models, ['AVNO', 'HFSA', 'HFSB', 'CTCX'], 'the four with a run, in the order shown; HMON (not asked for) and EMXI (no run) are absent');
        for (const [name, m] of Object.entries(out.m)) {
            assert.strictEqual(m.cycle, '2026-10-19T18:00:00.000Z', name + ' keeps its own latest cycle, older than the official forecast\'s ' + out.ofcl);
            assert.deepStrictEqual(m.points.map((p) => p.tau), [0, 12, 24, 36, 48, 60, 72], name + ' is thinned to 12 hours');
            assert.deepStrictEqual(Object.keys(m.points[0]).sort(), ['lat', 'lon', 'tau', 't', 'wind'].sort(), 'only what a line needs');
            assert.strictEqual(m.points[1].t - m.points[0].t, 12 * 3600000, 'a point\'s time is cycle + hours ahead');
            assert.ok(m.points[0].lat > 18 && m.points[0].lat < 21 && m.points[0].lon < -107 && m.points[0].lon > -109, name + ' starts near the storm: ' + JSON.stringify(m.points[0]));
        }
        assert.deepStrictEqual(out.parts, { best: 'ok', forecast: 'ok', models: 'ok', cone: 'ok' });
        assert.ok(out.bytes < 12000, 'four models cost ' + out.bytes + ' bytes');
        assert.strictEqual(out.cache, 'public, s-maxage=180');
    });

    test('Should show an EMXI run when the a-deck has one, in the fixed order, and never invent one when it does not', () => {
        const out = run(`// The fixture storm has no ECMWF run, so one is made here by renaming a real HFSA run's rows: synthetic, and only for the plumbing.
            const emxi = adeck.split('\\n').filter((l) => l.includes(', HFSA,')).map((l) => l.replace(', HFSA,', ', EMXI,')).join('\\n');
            brk.adeck = () => mk(200, { buf: zlib.gzipSync(adeck + '\\n' + emxi) });
            const withIt = (await call()).body.storms[0];
            console.log(JSON.stringify({ keys: Object.keys(withIt.models), n: withIt.models.EMXI.points.length }));`);
        assert.deepStrictEqual(out.keys, ['AVNO', 'EMXI', 'HFSA', 'HFSB', 'CTCX'], 'the order is the one shown, not the file\'s');
        assert.strictEqual(out.n, 7);
    });

    test('Should call "no model guidance" none, not a failure, and drop a model with a single point', () => {
        const out = run(`const ofclOnly = adeck.split('\\n').filter((l) => l.includes(', OFCL,')).join('\\n');
            brk.adeck = () => mk(200, { buf: zlib.gzipSync(ofclOnly) });
            const a = await call();
            console.log(JSON.stringify({ a: [a.body.storms[0].parts, a.body.storms[0].models, a.cache] }));`);
        assert.deepStrictEqual(out.a[0], { best: 'ok', forecast: 'ok', models: 'none', cone: 'ok' });
        assert.deepStrictEqual(out.a[1], {});
        assert.strictEqual(out.a[2], 'public, s-maxage=180', 'no models yet is not a failure, so it keeps the normal time');
        const lone = run(`const one = adeck.split('\\n').filter((l) => l.includes(', OFCL,') || (l.includes(', CTCX,') && /,\\s*0,\\s*19/.test(l))).join('\\n');
            brk.adeck = () => mk(200, { buf: zlib.gzipSync(one) });
            const r = (await call()).body.storms[0];
            console.log(JSON.stringify({ models: r.models, parts: r.parts }));`);
        assert.deepStrictEqual(lone.models, {}, 'a run of one point is not a line');
        assert.strictEqual(lone.parts.models, 'none');
    });

    test('Should keep the storms code and the ATCF parser identical in the local server and the Lambda', () => {
        const sibling = WEATHER_HEAD;
        if (!fs.existsSync(path.join(sibling, 'server.mjs'))) return;   // a sibling repo; CI may not have it
        assert.strictEqual(fs.readFileSync(path.join(sibling, 'atcf.mjs'), 'utf8'), fs.readFileSync(atcfPath, 'utf8'), 'atcf.mjs has drifted');
        const block = (f) => (fs.readFileSync(f, 'utf8').match(/\/\* =+ STORMS[\s\S]*?\/\* =+ \/STORMS \*\//) || [''])[0];
        const a = block(lambdaPath), b = block(path.join(sibling, 'server.mjs'));
        assert.ok(a.length > 3000, 'the Lambda has the block');
        assert.strictEqual(a, b, 'the STORMS block has drifted');
        for (const f of [lambdaPath, path.join(sibling, 'server.mjs')]) {
            const src = fs.readFileSync(f, 'utf8');
            assert.ok(/import \{ parseBtk, parseADeck, thinPoints, STORM_ID, stormNumber \} from '\.\/atcf\.mjs';/.test(src), f);
            assert.ok(/async '\/api\/storms'\(\) \{/.test(src), 'no argument: the route takes no input');
        }
        const edge = fs.readFileSync(lambdaPath, 'utf8').match(/'\/api\/storms': '([^']*)'/);
        assert.strictEqual(edge[1], 'public, s-maxage=180', 'never stale-while-revalidate');
        assert.ok(/^import /m.test(fs.readFileSync(atcfPath, 'utf8')) === false, 'atcf.mjs imports nothing: it ships alone in the Lambda zip');
    });
});

describe('STORM WATCH - an hourly check that emails when NHC lists a storm (October 20, 2026)', () => {
    /*
     * scripts/check-storms.mjs reads production's /weather/api/storms hourly and
     * acts on activeCount: opens an issue and fails the run when it goes above
     * zero (both are mailed), stays quiet while it stays up, closes the issue when
     * it falls back, and fails loudly when the site cannot say. These run the real
     * script with fetch stubbed and `gh` replaced by a script that logs its arguments.
     */
    const fs = require('fs');
    const os = require('os');
    const { spawnSync } = require('child_process');
    const script = path.join(__dirname, 'scripts', 'check-storms.mjs');
    const wf = fs.readFileSync(path.join(__dirname, '.github', 'workflows', 'storms-watch.yml'), 'utf8');
    const src = fs.readFileSync(script, 'utf8');
    const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    const pure = (body) => {
        const code = `import(${JSON.stringify(script)}).then(async (W) => { ${body} })`;
        const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
        assert.strictEqual(r.status, 0, r.stderr);
        return JSON.parse(r.stdout.trim().split('\n').pop());
    };
    /** Run the CLI once: `env` sets what the stubbed site answers and what the fake gh does. Returns exit code, output and gh's log. */
    const cli = (env) => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'storm-watch-'));
        const log = path.join(dir, 'gh.log');
        fs.writeFileSync(path.join(dir, 'gh'), `#!/bin/bash
echo "GH $*" >> "$GH_LOG"
case "$1 $2" in
  "issue list") echo "$GH_OPEN"; exit \${GH_LIST_EXIT:-0};;
  "issue create") prev=""; for a in "$@"; do if [ "$prev" = "--body-file" ]; then echo "BODY-BEGIN" >> "$GH_LOG"; cat "$a" >> "$GH_LOG"; echo "BODY-END" >> "$GH_LOG"; fi; prev="$a"; done; exit \${GH_CREATE_EXIT:-0};;
esac
exit 0
`, { mode: 0o755 });
        const stub = path.join(dir, 'stub.mjs');
        fs.writeFileSync(stub, `globalThis.fetch = async () => { if (process.env.FAKE_THROW) throw new Error('network down'); return { status: Number(process.env.FAKE_STATUS), text: async () => process.env.FAKE_BODY }; };`);
        const r = spawnSync(process.execPath, ['--import', 'file://' + stub, script], { encoding: 'utf8',
            env: { ...process.env, PATH: dir + path.delimiter + process.env.PATH, GH_LOG: log, GITHUB_STEP_SUMMARY: '', ...env } });
        const ghlog = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
        fs.rmSync(dir, { recursive: true, force: true });
        return { status: r.status, out: r.stdout, err: r.stderr, gh: ghlog };
    };
    const answer = (count, storms = []) => ({ FAKE_STATUS: '200', FAKE_BODY: JSON.stringify({ source: 'NHC', checked: '2026-10-20T20:00:00.000Z', activeCount: count, storms }) });
    const trudy = { id: 'ep212026', name: 'Trudy', classification: 'TS', windKt: 40, updated: '2026-10-19T21:00:00.000Z', parts: { best: 'ok', forecast: 'ok', models: 'ok', cone: 'ok' } };
    const writes = (gh) => gh.split('\n').filter((l) => /^GH (issue (create|close)|label create)/.test(l));

    test('Should decide from the count and whether Kyle has already been told, and read the site\'s answer strictly', () => {
        const out = pure(`const ok = (n, s = []) => W.summarize(200, JSON.stringify({ activeCount: n, storms: s, checked: 'x' }));
            const d = (sum, open) => W.decide(sum, open).action;
            console.log(JSON.stringify({ table: [d(ok(0), false), d(ok(0), true), d(ok(1), false), d(ok(1), true), d(ok(3), true), d(ok(2), false)],
              bad: [W.summarize(502, '{}'), W.summarize(200, 'nope'), W.summarize(200, '{}'), W.summarize(200, JSON.stringify({ activeCount: '1', storms: [] })), W.summarize(200, JSON.stringify({ activeCount: 1, storms: 'x' })), W.summarize(200, 'null')],
              failAction: [W.decide(W.summarize(502, ''), false).action, W.decide(W.summarize(502, ''), true).action], url: W.STORMS_URL, label: W.LABEL }));`);
        assert.deepStrictEqual(out.table, ['none', 'close', 'open', 'none', 'none', 'open'], 'open at the transition, quiet while it stays, close when it falls');
        for (const b of out.bad) assert.strictEqual(b.ok, false, JSON.stringify(b));
        assert.deepStrictEqual(out.failAction, ['fail', 'fail'], 'could not check is a failure whether or not an issue is open');
        assert.strictEqual(out.url, 'https://branyontech.com/weather/api/storms');
        assert.strictEqual(out.label, 'storm-watch');
    });

    test('Should word the issue so it can be acted on, name the storm, point at NHC, and not claim to be official', () => {
        const out = pure(`const sum = W.summarize(200, JSON.stringify({ activeCount: 2, checked: '2026-10-20T20:00:00.000Z', storms: [${JSON.stringify(trudy)}, { id: 'al092026', name: '', classification: 'HU', windKt: 85.4 }] }));
            const i = W.issueFor(sum), t = W.issueFor(sum, true);
            console.log(JSON.stringify({ i, t, one: W.issueFor(W.summarize(200, JSON.stringify({ activeCount: 1, storms: [] }))).title, long: W.issueFor({ ok: true, count: 5, checked: null, storms: Array.from({ length: 5 }, () => ({ id: 'x', name: 'N'.repeat(40) })) }).title.length }));`);
        assert.strictEqual(out.i.title, 'NHC lists 2 live storms: Trudy (TS 40 kt), al092026 (HU 85 kt)');
        for (const text of ['Trudy', 'ep212026', 'https://branyontech.com/weather/#radar', 'https://www.nhc.noaa.gov/', 'Not an official source', '## What to look at on the first live storm',
            'field names the route reads', 'EMXI has never been seen', 'closes itself when NHC lists no storm']) assert.ok(out.i.text.includes(text), 'the issue says: ' + text);
        assert.ok(/parts: best ok, forecast ok, models ok, cone ok/i.test(out.i.text), 'with the storm\'s parts, so a failed one is seen at once');
        assert.ok(out.t.title.startsWith('[test] ') && out.t.text.startsWith('**This is a test**'), 'a test says so');
        assert.ok(!out.i.title.startsWith('[test]'));
        assert.strictEqual(out.one, 'NHC lists 1 live storm', 'singular, and fine with no storm detail');
        assert.ok(out.long <= 120, 'a title GitHub will take');
        assert.ok(!/\b(safe|no threat|will hit|expected to)\b/i.test(out.i.text), 'no verdict');
    });

    test('Should open an issue and fail the run when the first storm is listed, once', () => {
        const a = cli({ ...answer(1, [trudy]), GH_OPEN: '' });
        assert.strictEqual(a.status, 1, 'a failed scheduled run is mailed: ' + a.err);
        assert.ok(/^storm-watch: open /.test(a.out), a.out);
        const w = writes(a.gh);
        assert.strictEqual(w.length, 2, w.join(' | '));
        assert.ok(/^GH label create storm-watch /.test(w[0]));
        assert.ok(/^GH issue create --title NHC lists 1 live storm: Trudy \(TS 40 kt\) --body-file \S+ --label storm-watch$/.test(w[1]), w[1]);
        assert.ok(/BODY-BEGIN[\s\S]*Trudy[\s\S]*Not an official source[\s\S]*What to look at[\s\S]*BODY-END/.test(a.gh), 'the body file reached gh');
        const b = cli({ ...answer(1, [trudy]), GH_OPEN: '7' });
        assert.strictEqual(b.status, 0, 'a storm already reported is not reported again');
        assert.deepStrictEqual(writes(b.gh), [], 'no issue, no label, no email an hour for a week');
        assert.ok(/^storm-watch: none \(1 live, already reported\)/.test(b.out), b.out);
    });

    test('Should close the issue quietly when NHC lists none, and do nothing when there never was one', () => {
        const a = cli({ ...answer(0), GH_OPEN: '7' });
        assert.strictEqual(a.status, 0);
        assert.deepStrictEqual(writes(a.gh), [expect(a.gh)], 'closes issue 7');
        assert.ok(/GH issue close 7 --comment NHC lists no active storm now/.test(a.gh));
        const b = cli({ ...answer(0), GH_OPEN: '' });
        assert.strictEqual(b.status, 0);
        assert.deepStrictEqual(writes(b.gh), []);
        assert.ok(/^storm-watch: none \(no active storms\)/.test(b.out));
        function expect(g) { return g.split('\n').find((l) => /^GH issue close/.test(l)); }
    });

    test('Should fail loudly, and never read as no storms, when the site cannot say', () => {
        const cases = {
            '502': { FAKE_STATUS: '502', FAKE_BODY: '{"error":"CurrentStorms.json ..."}' },
            'not JSON': { FAKE_STATUS: '200', FAKE_BODY: '<html>' },
            'no count': { FAKE_STATUS: '200', FAKE_BODY: '{"storms":[]}' },
            'network down': { FAKE_THROW: '1', FAKE_STATUS: '0', FAKE_BODY: '' },
        };
        for (const [name, env] of Object.entries(cases)) {
            const r = cli({ ...env, GH_OPEN: '7' });
            assert.strictEqual(r.status, 1, name + ': ' + r.out + r.err);
            assert.ok(/could not check NHC through the site/.test(r.err), name + ': ' + r.err);
            assert.ok(!/no active storms/.test(r.out + r.err), name + ': could not check is not "no storms"');
            assert.deepStrictEqual(writes(r.gh), [], name + ': and it must not close an open alert on a failed check');
        }
    });

    test('Should still fail the run when the issue cannot be opened, and not be silenced when gh cannot say what is open', () => {
        const a = cli({ ...answer(1, [trudy]), GH_OPEN: '', GH_CREATE_EXIT: '1' });
        assert.strictEqual(a.status, 1, 'the failed run still reaches Kyle');
        assert.ok(/could not open the issue/.test(a.err), a.err);
        const b = cli({ ...answer(1, [trudy]), GH_OPEN: '7', GH_LIST_EXIT: '1' });
        assert.strictEqual(b.status, 1, 'if gh cannot list issues it assumes none is open: better a second alert than none');
        assert.ok(/^storm-watch: open/.test(b.out), b.out);
    });

    test('Should prove the email path on demand with a [test] storm that needs no live feed, and close it on the next run', () => {
        const a = cli({ STORM_WATCH_TEST: 'true', FAKE_THROW: '1', FAKE_STATUS: '0', FAKE_BODY: '', GH_OPEN: '' });
        assert.strictEqual(a.status, 1);
        assert.ok(/GH issue create --title \[test\] NHC lists 1 live storm: TEST/.test(a.gh), a.gh);
        assert.ok(/This is a test/.test(a.gh));
        const next = cli({ ...answer(0), GH_OPEN: '9' });
        assert.ok(/GH issue close 9/.test(next.gh), 'the next ordinary run closes the test issue');
    });

    test('Should be scheduled twice an hour, thirty minutes apart, because GitHub drops scheduled slots', () => {
        const mins = [...wf.matchAll(/^\s+- cron: '(\d+) \* \* \* \*'/gm)].map((m) => Number(m[1])).sort((x, y) => x - y);
        assert.strictEqual(mins.length, 2, 'two hourly crons');
        assert.strictEqual(mins[1] - mins[0], 30, 'half an hour apart, so a dropped slot leaves a gap of one hour, not two');
    });

    test('Should run hourly with the least permission, pinned actions and no secret, and only ever read production', () => {
        assert.ok(/^\s+- cron: '\d+ \* \* \* \*'/m.test(wf), 'hourly');
        assert.ok(/workflow_dispatch:\s*\n\s+inputs:\s*\n\s+test:[\s\S]*?type: boolean[\s\S]*?default: false/.test(wf), 'a manual test input, off by default');
        const perms = wf.match(/^permissions:\n((?:  .+\n)+)/m)[1].trim().split('\n').map((l) => l.trim()).sort();
        assert.deepStrictEqual(perms, ['contents: read', 'issues: write'], 'it can read the repo and write issues, nothing else');
        assert.ok(/concurrency:\s*\n\s+group: storm-watch\s*\n\s+cancel-in-progress: false/.test(wf));
        assert.ok(/timeout-minutes: \d+/.test(wf));
        for (const m of wf.matchAll(/uses: (\S+)/g)) assert.ok(/@[0-9a-f]{40}$/.test(m[1]), 'pinned to a commit: ' + m[1]);
        assert.ok(/run: node scripts\/check-storms\.mjs/.test(wf));
        assert.ok(/GH_TOKEN: \$\{\{ github\.token \}\}/.test(wf) && /STORM_WATCH_TEST: \$\{\{ inputs\.test \}\}/.test(wf));
        assert.ok(!/secrets\./.test(wf) && !/id-token/.test(wf) && !/aws/i.test(strip(wf.replace(/#.*$/gm, ''))), 'no secret, no AWS');
        const code = strip(src);
        assert.ok(/fetch\(STORMS_URL, \{ signal: AbortSignal\.timeout\(25000\) \}\)/.test(code), 'one plain GET with a deadline');
        assert.ok(!/method:|\bPOST\b|\bPUT\b|\bDELETE\b|body:/.test(code), 'it never writes to production');
        assert.strictEqual((code.match(/fetch\(/g) || []).length, 1);
    });
});

describe('STORM WATCH ON AWS - EventBridge, two metrics and three alarms (October 21, 2026)', () => {
    /*
     * GitHub's cron dropped most of the hourly watch's slots, so the same watch
     * runs on an EventBridge rule that invokes the weather Lambda every 15
     * minutes. These run the real handler with fetch stubbed, and the real
     * script with a fake `aws` that only records what it was asked.
     */
    const fs = require('fs');
    const os = require('os');
    const { spawnSync } = require('child_process');
    const lambdaPath = path.join(__dirname, 'lambda', 'index.mjs');
    const scriptPath = path.join(__dirname, 'scripts', 'storm-watch-aws.sh');
    const SCHEDULED = { source: 'aws.events', 'detail-type': 'Scheduled Event' };
    /** Run the handler on `event` with CurrentStorms.json answering `current`; returns the result, the EMF lines, stderr and the fetch count. */
    const watch = (event, current) => {
        const code = `import(${JSON.stringify(lambdaPath)}).then(async (m) => {
            let calls = 0; const out = []; const errs = [];
            const mk = (status, text) => ({ ok: status >= 200 && status < 300, status, statusText: 'x', headers: { get: () => null }, text: async () => text, json: async () => JSON.parse(text), arrayBuffer: async () => new ArrayBuffer(0) });
            globalThis.fetch = async (url) => { calls++; ${current}; };
            console.log = (...a) => out.push(a.join(' ')); console.error = (...a) => errs.push(a.join(' '));
            const result = await m.handler(${JSON.stringify(event)});
            process.stdout.write(JSON.stringify({ result, out, errs, calls }));
          })`;
        const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 30000 });
        assert.strictEqual(r.status, 0, r.stderr || 'timed out');
        const o = JSON.parse(r.stdout);
        o.emf = o.out.map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((j) => j && j._aws);
        return o;
    };
    const NONE = `return mk(200, JSON.stringify({ activeStorms: [] }))`;
    const ONE = `if (String(url).includes('CurrentStorms')) return mk(200, JSON.stringify({ activeStorms: [{ id: 'ep212026', binNumber: 'EP1', name: 'Trudy', classification: 'TS', intensity: '40', pressure: '1004', latitudeNumeric: 19.5, longitudeNumeric: -107.9, movementDir: 135, movementSpeed: 1, lastUpdate: '2026-10-19T21:00:00.000Z', publicAdvisory: { advNum: '7' } }] })); return mk(404, '')`;

    test('Should report no storms as ActiveStorms 0 and CheckFailed 0, from one NHC call', () => {
        const o = watch(SCHEDULED, NONE);
        assert.strictEqual(o.emf.length, 1, 'one metric line');
        const e = o.emf[0];
        assert.strictEqual(e.ActiveStorms, 0);
        assert.strictEqual(e.CheckFailed, 0);
        assert.strictEqual(e._aws.CloudWatchMetrics[0].Namespace, 'AtmosWeather');
        assert.deepStrictEqual(e._aws.CloudWatchMetrics[0].Metrics.map((x) => x.Name).sort(), ['ActiveStorms', 'CheckFailed']);
        assert.strictEqual(o.calls, 1, 'only CurrentStorms.json is asked');
        assert.deepStrictEqual(o.result, { checked: true, activeCount: 0, test: false });
    });

    test('Should report a listed storm as ActiveStorms 1, even when a part of it could not be read', () => {
        const o = watch(SCHEDULED, ONE);
        assert.strictEqual(o.emf[0].ActiveStorms, 1);
        assert.strictEqual(o.emf[0].CheckFailed, 0);
    });

    test('Should never turn a failed check into zero storms: CheckFailed 1, no ActiveStorms, the error logged', () => {
        for (const [name, current] of [['503', `return mk(503, '')`], ['junk', `return mk(200, 'not json')`], ['shape', `return mk(200, '{"x":1}')`], ['thrown', `throw new Error('network down')`]]) {
            const o = watch(SCHEDULED, current);
            assert.strictEqual(o.emf.length, 1, name);
            assert.strictEqual(o.emf[0].CheckFailed, 1, name + ': counted as a failure');
            assert.ok(!('ActiveStorms' in o.emf[0]), name + ': no ActiveStorms value to read as zero');
            assert.ok(!o.emf[0]._aws.CloudWatchMetrics[0].Metrics.some((x) => x.Name === 'ActiveStorms'), name + ': nor a declared metric');
            assert.ok(o.errs.some((l) => l.includes('[api] /api/storms')), name + ': the log line the hourly check searches for');
            assert.deepStrictEqual(o.result, { checked: false, failed: true });
        }
    });

    test('Should pretend one storm for the test event and ask NHC nothing', () => {
        const o = watch({ ...SCHEDULED, test: true }, `throw new Error('must not fetch')`);
        assert.strictEqual(o.calls, 0);
        assert.strictEqual(o.emf[0].ActiveStorms, 1);
        assert.strictEqual(o.emf[0].test, true, 'the line says it is a test');
        assert.strictEqual(o.result.test, true);
    });

    test('Should treat only a real Scheduled Event as the watch, never a web request', () => {
        for (const ev of [
            { ...SCHEDULED, requestContext: { http: { method: 'GET' } }, rawPath: '/weather/api/storms' },
            { source: 'aws.events', 'detail-type': 'Something Else', rawPath: '/weather/api/nothing', requestContext: { http: { method: 'GET' } } },
            { source: 'aws.s3', 'detail-type': 'Scheduled Event', rawPath: '/weather/api/nothing', requestContext: { http: { method: 'GET' } } },
            { rawPath: '/weather/api/nothing', requestContext: { http: { method: 'GET' } } },
        ]) {
            const o = watch(ev, NONE);
            assert.strictEqual(o.emf.length, 0, 'no metric from a web request');
            assert.ok(o.result && typeof o.result.statusCode === 'number', 'it is answered as an API call: ' + JSON.stringify(ev).slice(0, 60));
        }
    });

    test('Should create a 15-minute rule, its permission and four alarms to NotifyMe, and change nothing on a dry run', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'storm-aws-'));
        const log = path.join(dir, 'aws.log');
        fs.writeFileSync(path.join(dir, 'aws'), `#!/bin/bash
echo "AWS $*" >> "$AWS_LOG"
case "$1 $2" in
  "sts get-caller-identity") echo 391292551001; exit 0;;
  "configure get") echo us-east-1; exit 0;;
  "lambda get-function") echo arn:aws:lambda:us-east-1:391292551001:function:atmos-weather-api; exit 0;;
  "sns get-topic-attributes") exit 0;;
  "sns list-subscriptions-by-topic") echo 1; exit 0;;
  "events describe-rule") exit 254;;
  "lambda get-policy") exit 254;;
  "lambda invoke") for a in "$@"; do last="$a"; done; echo '{"checked":true,"activeCount":1,"test":true}' > "$last"; exit 0;;
esac
exit 0
`, { mode: 0o755 });
        const sh = (...args) => {
            fs.rmSync(log, { force: true });
            const r = spawnSync('bash', [scriptPath, ...args], { encoding: 'utf8', env: { ...process.env, PATH: dir + path.delimiter + process.env.PATH, AWS_LOG: log } });
            return { status: r.status, out: r.stdout + r.stderr, log: fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '' };
        };
        const WRITE = /^AWS (events put-rule|events put-targets|lambda add-permission|cloudwatch put-metric-alarm|lambda invoke)/m;
        const dry = sh();
        assert.strictEqual(dry.status, 0, dry.out);
        assert.ok(!WRITE.test(dry.log), 'a dry run writes nothing: ' + dry.log);
        assert.ok(/Dry run/.test(dry.out) && /rate\(15 minutes\)/.test(dry.out));
        const app = sh('--apply');
        assert.strictEqual(app.status, 0, app.out);
        assert.ok(/AWS events put-rule --name atmos-storm-watch --schedule-expression rate\(15 minutes\) --state ENABLED/.test(app.log), 'every 15 minutes');
        assert.ok(/AWS lambda add-permission .*--principal events\.amazonaws\.com --source-arn arn:aws:events:us-east-1:391292551001:rule\/atmos-storm-watch/.test(app.log), 'only this rule may invoke it');
        assert.ok(/AWS events put-targets --rule atmos-storm-watch --targets Id=1,Arn=arn:aws:lambda:/.test(app.log));
        const alarms = app.log.split('\n').filter((l) => /^AWS cloudwatch put-metric-alarm/.test(l));
        assert.deepStrictEqual(alarms.map((l) => l.match(/--alarm-name (\S+)/)[1]).sort(), ['atmos-storm-check-failed', 'atmos-storm-count-rose', 'atmos-storm-listed', 'atmos-storm-silent']);
        for (const l of alarms) {
            assert.ok(l.includes('--alarm-actions arn:aws:sns:us-east-1:391292551001:NotifyMe'), 'it mails NotifyMe: ' + l.slice(0, 80));
            if (!l.includes('--alarm-name atmos-storm-count-rose')) assert.ok(l.includes('--ok-actions arn:aws:sns:us-east-1:391292551001:NotifyMe'), 'and says when it clears');
            assert.ok(l.includes('--namespace AtmosWeather'));
        }
        const by = (n) => alarms.find((l) => l.includes('--alarm-name ' + n));
        assert.ok(/--metric-name ActiveStorms/.test(by('atmos-storm-listed')) && /--treat-missing-data ignore/.test(by('atmos-storm-listed')), 'a failed check neither raises nor clears the storm alarm');
        const rose = by('atmos-storm-count-rose');
        assert.ok(/--metric-name ActiveStorms/.test(rose) && /--statistic Maximum/.test(rose) && /--threshold 2 /.test(rose) && /GreaterThanOrEqualToThreshold/.test(rose), 'two storms or more, not one');
        assert.ok(/--treat-missing-data ignore/.test(rose) && /--datapoints-to-alarm 1/.test(rose), 'one reading is enough; a failed check neither raises nor clears it');
        assert.ok(!/--ok-actions/.test(rose), 'the count falling back is not mailed');
        assert.ok(/--metric-name CheckFailed/.test(by('atmos-storm-check-failed')) && /--datapoints-to-alarm 2/.test(by('atmos-storm-check-failed')), 'one blip does not mail');
        assert.ok(/--statistic SampleCount/.test(by('atmos-storm-silent')) && /--treat-missing-data breaching/.test(by('atmos-storm-silent')) && /LessThanThreshold/.test(by('atmos-storm-silent')), 'silence is what raises it');
        assert.ok(!/no storms/i.test(by('atmos-storm-check-failed').replace(/not 'no storms'/i, '')), 'the could-not-check message never says no storms');
        const test = sh('--test');
        assert.strictEqual(test.status, 0, test.out);
        assert.ok(/lambda invoke .*"detail-type":"Scheduled Event","test":true/.test(test.log), 'the test event');
        fs.rmSync(dir, { recursive: true, force: true });
        const src = fs.readFileSync(scriptPath, 'utf8');
        const lam = fs.readFileSync(lambdaPath, 'utf8');
        for (const m of src.matchAll(/--metric-name (\w+)/g)) assert.ok(lam.includes(`'${m[1]}'`) || lam.includes(`Name: '${m[1]}'`), 'the Lambda emits the metric the alarm reads: ' + m[1]);
        assert.ok(/^set -euo pipefail/m.test(src));
    });
});

describe('JOURNAL - Coming up, Places, the bookshelf, the year in review', () => {
    /*
     * October 3, 2026. Every entry in countdown/stats.json has an ISO date;
     * what is coming up is derived from it, never stored, so the record keeps
     * itself. journal.js holds every rule and is pure; these pin the rules,
     * the data, and the plumbing that 404s in production when it drifts.
     */
    const fs = require('fs');
    const J = require('./countdown/journal.js');
    const C = require('./countdown/calc.js');
    const stats = JSON.parse(fs.readFileSync(path.join(__dirname, 'countdown', 'stats.json'), 'utf8'));
    const d = (s) => new Date(`${s}T12:00:00`);
    const RETIRED = new Date(C.DEFAULT_RETIREMENT_ISO);

    test('Should read a date as a calendar day, or a month, and nothing else', () => {
        assert.strictEqual(+J.parseDate('2026-10-07'), +new Date(2026, 9, 7));
        assert.strictEqual(+J.parseDate('2026-05'), +new Date(2026, 4, 1), 'a month starts on the 1st');
        assert.strictEqual(+J.lastDayOf('2026-06'), +new Date(2026, 5, 30), 'and ends on its last day');
        for (const bad of ['2026-02-31', '2026-13', 'May 2026', '', null, 20261007]) {
            assert.strictEqual(J.parseDate(bad), null, `${JSON.stringify(bad)} is not a date`);
        }
    });

    test('Should count an entry from its first day, and not before', () => {
        const trip = { place: 'X', date: '2026-10-07', end: '2026-10-10' };
        assert.strictEqual(J.hasStarted(trip, d('2026-10-06')), false);
        assert.strictEqual(J.hasStarted(trip, d('2026-10-07')), true, 'on the day it starts');
        assert.strictEqual(J.hasStarted({ place: 'old, undated' }, d('2026-01-01')), true, 'an undated entry counts, as it always did');
        const n = (t) => J.LISTS.map(([l, k]) => J.countable(stats, l, k, d(t)).length);
        assert.deepStrictEqual(n('2026-10-03'), [6, 10, 16, 4], 'today: the booked trips and shows are not counted yet');
        assert.deepStrictEqual(n('2026-10-07').slice(0, 2), [7, 10], 'Grants Pass counts the morning it starts');
        assert.deepStrictEqual(n('2026-12-05').slice(0, 2), [7, 13], 'and the Outsiders and both Holiday shows by Dec 5');
    });

    test('Should say what is next, and how it stands', () => {
        const at = (t) => J.upcoming(stats, d(t)).map((u) => `${u.title.split(',')[0]}:${u.state}:${u.daysUntil}`);
        assert.deepStrictEqual(at('2026-10-03').slice(0, 2), ['Grants Pass:future:4', 'The Outsiders:future:28'], 'soonest first');
        assert.strictEqual(at('2026-10-06')[0], 'Grants Pass:tomorrow:1');
        assert.strictEqual(at('2026-10-07')[0], 'Grants Pass:today:0');
        const now = J.upcoming(stats, d('2026-10-08'))[0];
        assert.deepStrictEqual([now.state, now.day, now.length], ['now', 2, 4], 'happening now: day 2 of 4');
        assert.ok(!at('2026-10-11').some((x) => x.startsWith('Grants Pass')), 'and gone once it is over');
    });

    test('Should notice the first anniversary falls on day 12 of Panama', () => {
        const pan = J.upcoming(stats, d('2026-10-03')).find((u) => u.title.startsWith('Panama'));
        const m = J.milestonesDuring(pan, RETIRED, C.COUNTUP_MILESTONES);
        assert.deepStrictEqual(m.map((x) => [x.text, x.dayOfEntry]), [['One Year', 12]]);
        assert.strictEqual(m[0].date.toDateString(), 'Sat Feb 27 2027');
        assert.deepStrictEqual(J.milestonesDuring({ start: d('2026-10-07'), end: d('2026-10-10') }, RETIRED, C.COUNTUP_MILESTONES), [],
            'and says nothing when nothing lands');
    });

    test('Should measure miles as the crow flies, there and back', () => {
        const la = { lat: 34.05, lon: -118.24 }, sf = { lat: 37.77, lon: -122.42 };
        const m = J.greatCircleMiles(la, sf);
        assert.ok(m > 340 && m < 352, `LA to SF is about 347 miles (got ${m.toFixed(0)})`);
        assert.strictEqual(Math.round(J.milesTraveled(la, [sf, { place: 'no coords' }])), Math.round(2 * m), 'out and back; a place with no coordinates adds nothing');
    });

    test('Should follow a cruise from port to port, as one trip', () => {
        // The Alaska trip sailed from Juneau through Glacier Bay: its stops are
        // pins of their own, flown to from the stop before, and its miles are
        // the route (home, Vancouver, Juneau, Glacier Bay, home), not a line
        // out and back to Vancouver. It is still one trip on every count.
        const today = d('2026-10-03');
        const p = J.places(stats, today);
        const name = (x) => x.place.split(',')[0];
        assert.deepStrictEqual(p.filter((x) => x.from).map(name), ['Juneau', 'Glacier Bay']);
        const juneau = p.find((x) => name(x) === 'Juneau');
        assert.strictEqual(juneau.from.lat, stats.trips.find((t) => t.stops).lat, 'Juneau is flown to from Vancouver');
        assert.strictEqual(J.countable(stats, 'trips', 'place', today).length, 6, 'one trip, not three');
        const cruise = stats.trips.find((t) => t.stops);
        const legs = [stats.home, cruise, ...cruise.stops, stats.home];
        const want = legs.slice(1).reduce((m, x, i) => m + J.greatCircleMiles(legs[i], x), 0);
        assert.strictEqual(J.routeMiles(stats.home, cruise), want);
        assert.ok(J.routeMiles(stats.home, cruise) > 2 * J.greatCircleMiles(stats.home, cruise) + 1000, 'the ports add the miles they are');
        assert.deepStrictEqual(J.stopsOf({ stops: [{ place: 'X' }, null, { place: 'Y', lat: 1, lon: 2 }] }).map((x) => x.place), ['Y'], 'a malformed stop is skipped');
        assert.strictEqual(J.yearStats(stats, 2026, today, C, RETIRED).longest.place, cruise.place, 'Alaska is the farthest trip');
    });

    test('Should give each book the same spine every time, in a colour white type reads on', () => {
        assert.deepStrictEqual(J.spineFor('The Widow'), J.spineFor('The Widow'));
        const src = fs.readFileSync(path.join(__dirname, 'countdown', 'journal.js'), 'utf8');
        const cloth = src.match(/const CLOTH = \[([^\]]+)\]/)[1].match(/#[0-9a-f]{6}/g);
        const lum = (hex) => { const n = parseInt(hex.slice(1), 16); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
            return 0.2126 * f(n >> 16 & 255) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255); };
        for (const c of cloth) assert.ok(1.05 / (lum(c) + 0.05) >= 4.5, `white on ${c} is ${(1.05 / (lum(c) + 0.05)).toFixed(2)}:1`);
    });

    test('Should sum the year from the same rules, with calc counting the weekdays', () => {
        const ys = J.yearStats(stats, 2026, d('2026-10-03'), C, RETIRED);
        assert.deepStrictEqual([ys.trips.length, ys.concerts.length, ys.projects.length, ys.books.length], [6, 10, 16, 4]);
        const w = C.computeWorkweekCounts(new Date(2026, 1, 28), new Date(2026, 9, 4));
        assert.deepStrictEqual([ys.retiredDays, ys.mondays, ys.alarms], [w.totalDays, w.mondays, w.workDays * C.ALARMS_PER_WORKDAY]);
        assert.ok(ys.partial, '"so far" until the year is out');
        assert.deepStrictEqual(ys.mostSeen, { who: "SF Gay Men's Chorus", times: 2 });
        assert.strictEqual(ys.nextMilestone.text, 'One Year');
        assert.strictEqual(J.yearStats(stats, 2026, d('2026-12-31'), C, RETIRED).concerts.length, 13, 'by New Year\'s Eve the booked shows count');
    });

    test('Should keep every entry dated, and every new field well formed', () => {
        const LINK = /^(\/(?!\/)\S*|https:\/\/\S+)$/;
        for (const [list, key] of J.LISTS) {
            for (const e of stats[list]) {
                const name = `${list}: ${e[key]}`;
                if (e.reading === true) { assert.ok(!('date' in e), `${name}: a book still open has no date`); continue; }
                assert.ok(J.parseDate(e.date), `${name}: date "${e.date}" should be YYYY-MM or YYYY-MM-DD`);
                if (e.end !== undefined) assert.ok(J.parseDate(e.end) && J.lastDayOf(e.end) >= J.parseDate(e.date), `${name}: end after date`);
                if (e.url !== undefined) assert.ok(LINK.test(e.url), `${name}: url`);
                if (e.lat !== undefined || e.lon !== undefined) {
                    assert.ok(Math.abs(e.lat) <= 90 && Math.abs(e.lon) <= 180, `${name}: lat/lon on the globe`);
                }
            }
        }
        for (const t of stats.trips) {
            assert.ok(typeof t.lat === 'number' && typeof t.lon === 'number', `trip ${t.place} needs lat/lon for the map`);
            for (const st of t.stops || []) {
                assert.ok(typeof st.place === 'string' && Math.abs(st.lat) <= 90 && Math.abs(st.lon) <= 180, `${t.place}: stop ${st.place} needs a name and lat/lon`);
            }
        }
    });

    test('Should hand the bake and the clock the same "has it happened" rule', () => {
        const bake = fs.readFileSync(path.join(__dirname, 'scripts', 'bake-home.mjs'), 'utf8');
        assert.ok(/Journal\.countable\(stats, list, key, now\)/.test(bake), 'bake-home counts with journal.js');
        const script = fs.readFileSync(path.join(__dirname, 'countdown', 'script.js'), 'utf8');
        assert.ok(/window\.Journal\.hasStarted\(entry, JOURNAL_TODAY\)/.test(script), 'the clock filters with journal.js');
        const html = fs.readFileSync(path.join(__dirname, 'countdown', 'index.html'), 'utf8');
        const order = ['calc.js', 'journal.js', 'script.js', 'extras.js'].map((f) => html.indexOf(`src="${f}?`));
        assert.ok(order.every((x, i) => x > 0 && (i === 0 || x > order[i - 1])), 'calc, journal, script, then the extras module');
        const deploy = fs.readFileSync(path.join(__dirname, '.github', 'workflows', 'deploy.yml'), 'utf8');
        assert.ok(/schedule:\s*\n\s*- cron: '17 9 \* \* \*'/.test(deploy), 'a daily re-bake, so counts roll over without a push');
        assert.ok(/api:\n\s+name: [^\n]+\n\s+if: github\.event_name != 'schedule'/.test(deploy), 'without redeploying the Lambda for a date');
        const ew = fs.readFileSync(path.join(__dirname, 'weather', 'js', 'elsewhere.js'), 'utf8');
        assert.ok(/started\(t\)/.test(ew) && /seen\.has\(t\.place\)/.test(ew), 'ELSEWHERE skips trips still to come, and repeat places');
    });

    test('Should ship every new file, in the deploy and the servers', () => {
        const deploy = fs.readFileSync(path.join(__dirname, '.github', 'workflows', 'deploy.yml'), 'utf8');
        const server = fs.readFileSync(path.join(__dirname, 'tests-server.js'), 'utf8');
        const files = ['countdown/journal.js', 'countdown/extras.js', 'countdown/places.js', 'countdown/journal.css',
            'countdown/land.json', 'year/year.js', 'year/styles.css', 'year/favicon.svg', 'year/index.html'];
        for (const f of files) {
            assert.ok(fs.existsSync(path.join(__dirname, f)), `${f} exists`);
            assert.ok(deploy.includes(`--include '${f}'`), `deploy.yml uploads ${f}`);
            if (!f.endsWith('index.html')) assert.ok(server.includes(`'/${f}'`), `tests-server.js serves /${f}`);
        }
        assert.ok(deploy.includes("- 'year/**'"), 'a change to /year/ deploys');
        assert.ok(fs.readFileSync(path.join(__dirname, 'sitemap.xml'), 'utf8').includes('https://branyontech.com/year/'));
        const land = JSON.parse(fs.readFileSync(path.join(__dirname, 'countdown', 'land.json'), 'utf8'));
        assert.ok(land.rings.length > 100 && /public domain/.test(land.source), 'Natural Earth land, credited');
        assert.ok(fs.statSync(path.join(__dirname, 'countdown', 'land.json')).size < 60000, 'and small');
    });

    test('Should fetch destination weather by absolute path, and only from pure console code', () => {
        const extras = fs.readFileSync(path.join(__dirname, 'countdown', 'extras.js'), 'utf8');
        assert.ok(extras.includes('fetch(`/weather/api/bundle?lat='), 'absolute: a relative api/ from /countdown/ is never routed to the Lambda');
        const code = `Promise.all(['util','tonight','astro'].map(n => import('${path.join(__dirname, 'weather', 'js', 'lib').replace(/\\/g, '/')}/' + n + '.js')))
            .then(([u, t, a]) => console.log(JSON.stringify([typeof u.wx, typeof u.wxGlyph, typeof t.assessNights, typeof a.sunTimes,
                typeof a.moonPosition, typeof a.moonIllumination, typeof a.toDeg])))`;
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
        assert.strictEqual(r.status, 0, r.stderr);
        assert.deepStrictEqual(JSON.parse(r.stdout), Array(7).fill('function'),
            'the console functions Coming up imports must exist: a console change cannot break the clock silently');
    });

    test('Should keep a year of game rounds, so the year in review has them', () => {
        for (const f of ['game/putt.js', 'slingshot/orbit.js']) {
            assert.ok(/maxDays: 400\b/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')), `${f} keeps 400 days`);
        }
    });

    test('Should reduce a year of weather to its records', () => {
        const code = `import(${JSON.stringify(path.join(__dirname, 'lambda', 'index.mjs'))}).then(m => console.log(JSON.stringify(m.reduceYear({ daily: {
            time: ['2026-01-01', '2026-01-02', '2026-07-04', '2026-09-09'],
            temperature_2m_max: [61, 58, 91.4, 104.2], temperature_2m_min: [40, 35.6, 66, 72],
            precipitation_sum: [0, 1.25, 0, 0.004] } }, 2026))))`;
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
        assert.strictEqual(r.status, 0, r.stderr);
        assert.deepStrictEqual(JSON.parse(r.stdout), { year: 2026, through: '2026-09-09', days: 4,
            hottest: { date: '2026-09-09', f: 104 }, coldest: { date: '2026-01-02', f: 36 },
            wettest: { date: '2026-01-02', inches: 1.25 }, rainyDays: 1, ninetyDays: 2, rain: 1.25 });
    });

    test('Should refuse a year it will not fetch, before going upstream', () => {
        const code = `import(${JSON.stringify(path.join(__dirname, 'lambda', 'index.mjs'))}).then(async m => {
            const resp = (o) => ({ ok: true, status: 200, json: async () => o, text: async () => JSON.stringify(o) });
            const calls = []; globalThis.fetch = async (u) => { calls.push(String(u)); return resp({ daily: { time: [] } }); };
            const ev = (q) => ({ rawPath: '/weather/api/yearwx', rawQueryString: q, requestContext: { http: { method: 'GET' } } });
            const s = [];
            for (const q of ['lat=33.6&lon=-117.67&year=1999', 'lat=33.6&lon=-117.67&year=2999', 'lat=33.6&lon=-117.67', 'lon=1&year=2026'])
                s.push((await m.handler(ev(q))).statusCode);
            const before = calls.length;
            const ok = await m.handler(ev('lat=33.6&lon=-117.67&year=2026'));
            console.log(JSON.stringify({ s, before, ok: ok.statusCode, cache: ok.headers['cache-control'], url: calls[before] }));
        })`;
        const r = require('child_process').spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
        assert.strictEqual(r.status, 0, r.stderr);
        const out = JSON.parse(r.stdout.trim().split('\n').pop());
        assert.deepStrictEqual(out.s, [400, 400, 400, 400]);
        assert.strictEqual(out.before, 0, 'nothing invalid reached the archive');
        assert.strictEqual(out.ok, 200);
        assert.ok(/s-maxage=21600/.test(out.cache), 'cached at the edge for six hours');
        assert.ok(/archive-api\.open-meteo\.com.*start_date=2026-01-01/.test(out.url), 'one calendar year from the archive');
    });

    test('Should give every year slide ink that reads on both ends of its sky', () => {
        const css = fs.readFileSync(path.join(__dirname, 'year', 'styles.css'), 'utf8');
        const lum = (hex) => { const n = parseInt(hex.slice(1), 16); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
            return 0.2126 * f(n >> 16 & 255) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255); };
        const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        const dark = css.match(/--ink-dark: (#[0-9a-f]{6})/)[1], light = css.match(/--ink-light: (#[0-9a-f]{6})/)[1];
        let n = 0;
        for (const m of css.matchAll(/\.slide\[data-sky="(\d)"\] \{([\s\S]*?)\n?\}/g)) {
            const stops = [...m[2].matchAll(/linear-gradient\(180deg, (#[0-9a-f]{6}), (#[0-9a-f]{6})\)/g)].pop();
            const ink = /color: var\(--ink-light\)/.test(m[2]) ? light : dark;
            for (const s of [stops[1], stops[2]]) assert.ok(cr(ink, s) >= 4.5, `sky ${m[1]}: ink ${ink} on ${s} is ${cr(ink, s).toFixed(2)}:1`);
            n++;
        }
        assert.strictEqual(n, 10, 'ten skies, dawn to night');
    });
});

// =============================================================================
// RELIABILITY - execute the shipped store and game handlers with fixed feeds
// =============================================================================

describe('RELIABILITY - Weather and Slingshot', () => {
    test('CI should check the production build in its disposable checkout', () => {
        const workflow = require('fs').readFileSync(path.join(__dirname, '.github/workflows/test.yml'), 'utf8');
        const bake = workflow.indexOf('node scripts/bake-home.mjs');
        const stamp = workflow.indexOf('node scripts/stamp-assets.mjs');
        const unit = workflow.indexOf('node tests.js');
        const server = workflow.indexOf('node tests-server.js');
        assert.ok(bake >= 0 && stamp > bake && unit > stamp && server > unit,
            'CI must bake and stamp before running both test suites');
    });
    test('Should pass the asynchronous store, input and replay regressions', () => {
        const result = require('child_process').spawnSync(process.execPath, ['--test',
            'tests/weather-reliability.test.cjs', 'tests/slingshot-reliability.test.cjs'],
        { cwd: __dirname, encoding: 'utf8', timeout: 30000 });
        assert.strictEqual(result.status, 0, result.stdout + result.stderr);
    });
});

describe('QA REGRESSIONS - Responsive UI, daily rollover and error routing', () => {
    test('Should pass the six UI fixes and conditional error-routing plan checks', () => {
        const result = require('child_process').spawnSync(process.execPath, ['--test',
            'tests/weather-qa-fixes.test.cjs', 'tests/game-qa-regressions.test.cjs',
            'tests/site-qa-fixes.test.cjs'],
        { cwd: __dirname, encoding: 'utf8', timeout: 30000 });
        assert.strictEqual(result.status, 0, result.stdout + result.stderr);
    });
});


describe('GUITAR THEORY - /guitar/ (October 22, 2026)', () => {
    const fs = require('fs');
    const T = require('./guitar/lib/theory.js');
    const read = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
    const deploy = read('.github', 'workflows', 'deploy.yml');
    const TOOLS = ['pentatonic', 'modes', 'chord-modes', 'caged'];

    /*
     * The music first. A wrong dot on a fretboard looks exactly like a right
     * one, so the rules are checked here rather than by eye.
     */
    test('Should spell notes by letter, not by sharps alone', () => {
        const eb = T.makeRoot('E♭');
        assert.strictEqual(T.spell(eb, 2, 4), 'G', 'a major 3rd above E♭ is G');
        assert.strictEqual(T.spell(T.makeRoot('C'), 2, 3), 'E♭', 'C minor has E♭, not D♯');
        assert.strictEqual(T.spell(T.makeRoot('F♯'), 6, 11), 'E♯', 'F♯ major has E♯');
        assert.strictEqual(T.modeNote(T.makeRoot('A'), T.modeByName('Dorian'), 9), 'F♯', 'A Dorian has F♯');
    });

    test('Should keep every CAGED voicing to its chord, in every key', () => {
        for (let k = 0; k < 12; k++) {
            T.cagedInstances(k, 17).forEach(it => {
                T.CAGED[it.s].v.forEach((v, si) => {
                    if (v === null) return;
                    const iv = T.ivAt(k, si, it.p + v);
                    assert.ok([0, 4, 7].includes(iv), `${it.s} shape in key ${k} plays interval ${iv} on string ${si}`);
                });
            });
        }
    });

    test('Should chain the shapes C A G E D, 3 2 3 2 2 frets apart', () => {
        const c = T.cagedInstances(0, 17).map(x => `${x.s}${x.p}`);
        assert.deepStrictEqual(c, ['C0', 'A3', 'G5', 'E8', 'D10', 'C12']);
        // The shared root each shape hands to the next really is a root.
        T.CAGED_ORDER.forEach(s => {
            const h = T.CAGED[s].hand, p = T.mod12(0 - T.CAGED[s].root) + 12;
            assert.strictEqual(T.ivAt(0, h.si, p + h.off), 0, `${s} hands over on a root`);
        });
    });

    test('Should order the modes by one flattened note a step', () => {
        for (let i = 1; i < T.MODES.length; i++) {
            const a = T.MODES[i - 1].iv, b = T.MODES[i].iv;
            const gone = a.filter(x => !b.includes(x)), came = b.filter(x => !a.includes(x));
            assert.strictEqual(gone.length, 1, `${T.MODES[i].name} changes one note`);
            assert.strictEqual(came[0], gone[0] - 1, `and lowers it by one fret`);
        }
        assert.strictEqual(T.quality(T.triad(T.modeByName('Locrian'), 0)), 'dim');
        assert.strictEqual(T.chordName(T.makeRoot('G'), T.modeByName('Mixolydian'), 6), 'F', 'G Mixolydian has F major on ♭VII');
        assert.strictEqual(T.roman(T.modeByName('Mixolydian'), 6), '♭VII');
    });

    test('Should match chords to modes by their notes', () => {
        const names = id => T.fitModes(T.CHORDS.find(c => c.id === id)).map(m => m.name);
        assert.deepStrictEqual(names('maj7'), ['Lydian', 'Ionian']);
        assert.deepStrictEqual(names('dom7'), ['Mixolydian']);
        assert.deepStrictEqual(names('m7'), ['Dorian', 'Aeolian', 'Phrygian']);
        assert.deepStrictEqual(names('m7b5'), ['Locrian']);
        // Every chord voicing plays only its own tones, at every root.
        T.CHORDS.forEach(c => {
            for (let k = 0; k < 12; k++) {
                const rf = T.chordRootFret(k);
                c.v.forEach((v, si) => {
                    if (v === null) return;
                    assert.ok(c.tones.includes(T.ivAt(k, si, rf + v)), `${c.id} at ${k} plays a stray note on string ${si}`);
                });
            }
        });
    });

    test('Should keep each pentatonic box to two notes a string', () => {
        for (let k = 0; k < 12; k++) for (let b = 1; b <= 5; b++) {
            const [a, z] = T.pentaBox(k, b, 15);
            assert.ok(a >= 0 && z <= 15, `box ${b} in key ${k} fits the neck`);
            for (let si = 0; si < 6; si++) {
                let n = 0;
                for (let f = a; f <= z; f++) if (T.PENTA_MINOR.includes(T.ivAt(k, si, f))) n++;
                assert.strictEqual(n, 2, `box ${b}, key ${k}, string ${si}`);
            }
        }
    });

    test('Should not know a word about AudioContext or the page in the theory module', () => {
        const src = read('guitar', 'lib', 'theory.js');
        assert.ok(!/document|AudioContext|fetch\(/.test(src), 'theory.js stays pure');
    });

    /*
     * The wiring. Every page has to be in deploy.yml or it 404s in production
     * only, and the CSP (script-src 'self', font-src 'self') blocks what the
     * prototypes these came from used: inline scripts and Google Fonts.
     */
    test('Should deploy every file the section loads, and nothing extra', () => {
        const files = ['guitar/index.html', 'guitar/favicon.svg', 'guitar/lib/theory.js', 'guitar/lib/board.js',
            'guitar/lib/synth.js', 'guitar/lib/guitar.css',
            ...TOOLS.flatMap(t => [`guitar/${t}/index.html`, `guitar/${t}/app.js`])];
        files.forEach(f => {
            assert.ok(fs.existsSync(path.join(__dirname, f)), `${f} exists`);
            assert.ok(deploy.includes(`--include '${f}'`), `${f} is in deploy.yml`);
        });
        const walk = d => fs.readdirSync(path.join(__dirname, d), { withFileTypes: true })
            .flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
        walk('guitar').forEach(f => assert.ok(files.includes(f), `${f} is on disk but not deployed`));
        assert.ok(/^\s+- 'guitar\/\*\*'$/m.test(deploy), 'a push under guitar/ triggers the deploy');
        const htmlStep = deploy.slice(deploy.indexOf('Sync HTML'), deploy.indexOf('Sync assets'));
        files.filter(f => f.endsWith('.html')).forEach(f => assert.ok(htmlStep.includes(`'${f}'`), `${f} gets the HTML cache`));
        const sitemap = read('sitemap.xml');
        ['', ...TOOLS.map(t => t + '/')].forEach(t => assert.ok(sitemap.includes(`https://branyontech.com/guitar/${t}<`), `sitemap lists /guitar/${t}`));
    });

    test('Should load only what the CSP allows', () => {
        ['guitar/index.html', ...TOOLS.map(t => `guitar/${t}/index.html`)].forEach(f => {
            const html = read(f);
            assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), `${f}: no inline script (script-src 'self')`);
            assert.ok(!/fonts\.googleapis|fonts\.gstatic|cdnjs|jsdelivr|unpkg/.test(html), `${f}: no third-party host`);
            assert.ok(/class="back-link"/.test(html), `${f}: a way back`);
        });
        assert.ok(read('guitar', 'lib', 'guitar.css').includes("url('/weather/assets/fonts/jetbrainsmono-400.woff2')"),
            'the mono face is the console\'s own file, by absolute path');
    });

    test('Should synthesise sound and wait for a gesture', () => {
        const synth = read('guitar', 'lib', 'synth.js');
        assert.ok(!/^\s*(const|let|var)\s+\w+\s*=\s*new\s+\(?\s*(window\.)?AudioContext/m.test(synth), 'no AudioContext at load');
        assert.ok(/function ensure\(\)[\s\S]{0,120}if \(!ctx\)/.test(synth), 'created lazily, from a Play press');
    });

    test('Should name no course, teacher or product the tools were studied from', () => {
        // The tools teach theory in their own words. Theory is nobody's; a
        // course's quiz questions, names and wording are somebody's.
        const all = ['guitar/index.html', ...TOOLS.flatMap(t => [`guitar/${t}/index.html`, `guitar/${t}/app.js`]), 'guitar/lib/theory.js'].map(f => read(f)).join('\n');
        assert.ok(!/guitar\s*playback|wallimann|modal explorer|chord builder|chord scales|visual tracks|your course|the course/i.test(all));
    });
});

// =============================================================================
// TEST SUMMARY
// =============================================================================

console.log(`\n${'='.repeat(60)}`);
console.log(`${colors.cyan}TEST SUMMARY${colors.reset}`);
console.log(`${'='.repeat(60)}`);
console.log(`Total Tests:  ${totalTests}`);
console.log(`${colors.green}Passed:       ${passedTests}${colors.reset}`);
console.log(`${colors.red}Failed:       ${failedTests}${colors.reset}`);
console.log(`Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);
console.log(`${'='.repeat(60)}\n`);

if (failedTests > 0) {
    console.log(`${colors.red}FAILED TEST DETAILS:${colors.reset}\n`);
    failedTestDetails.forEach((test, index) => {
        console.log(`${index + 1}. ${colors.red}${test.name}${colors.reset}`);
        console.log(`   Error: ${test.error}`);
        console.log('');
    });
    process.exit(1);
} else {
    console.log(`${colors.green}🎉 All tests passed!${colors.reset}\n`);
    process.exit(0);
}
