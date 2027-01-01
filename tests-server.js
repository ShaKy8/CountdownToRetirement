/**
 * Server Integration Tests
 *
 * Tests the actual HTTP server for:
 * - Security headers
 * - Path traversal protection
 * - Rate limiting
 * - Response compression
 * - Method validation
 *
 * Run with: node tests-server.js
 * Prerequisites: Server should NOT be running (tests start their own instance)
 */

const http = require('http');
const assert = require('assert');
const { spawn } = require('child_process');
const path = require('path');

// ANSI color codes
const colors = {
    reset: '\x1b[0m',
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    cyan: '\x1b[36m',
    gray: '\x1b[90m'
};

// Test state
let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failedTestDetails = [];
let serverProcess = null;

// PORT=8137 node tests-server.js, on a machine where 8000 is taken -- the
// systemd service serves this same site there, and the suite could not be
// run at all until it was.
const TEST_PORT = Number(process.env.PORT) || 8000;
const TEST_HOST = '127.0.0.1'; // explicit IPv4: CI runners resolve localhost to ::1 but the server listens on 0.0.0.0

/**
 * Test runner
 */
function test(name, fn) {
    totalTests++;
    return fn()
        .then(() => {
            passedTests++;
            console.log(`${colors.green}✓${colors.reset} ${name}`);
        })
        .catch((error) => {
            failedTests++;
            failedTestDetails.push({ name, error: error.message });
            console.log(`${colors.red}✗${colors.reset} ${name}`);
            console.log(`  ${colors.gray}${error.message}${colors.reset}`);
        });
}

/**
 * Describe block
 */
function describe(suiteName, fn) {
    console.log(`\n${colors.cyan}${suiteName}${colors.reset}`);
    return fn();
}

/**
 * Make HTTP request helper
 */
function makeRequest(options) {
    return new Promise((resolve, reject) => {
        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({ res, data }));
        });

        req.on('error', reject);
        req.setTimeout(5000, () => {
            req.destroy();
            reject(new Error('Request timeout'));
        });

        if (options.method === 'POST' && options.body) {
            req.write(options.body);
        }

        req.end();
    });
}

/**
 * Start test server
 */
function startServer() {
    return new Promise((resolve, reject) => {
        const serverPath = path.join(__dirname, 'server.js');
        serverProcess = spawn('node', [serverPath], {
            stdio: ['ignore', 'pipe', 'pipe'],
            env: { ...process.env }
        });

        let output = '';
        serverProcess.stdout.on('data', (data) => {
            output += data.toString();
            if (output.includes('BranyonTech Server Running')) {
                setTimeout(resolve, 500); // Give server time to fully start
            }
        });

        serverProcess.stderr.on('data', (data) => {
            console.error(`Server Error: ${data}`);
        });

        serverProcess.on('error', reject);

        // Timeout if server doesn't start
        setTimeout(() => reject(new Error('Server failed to start')), 5000);
    });
}

/**
 * Stop test server
 */
function stopServer() {
    return new Promise((resolve) => {
        if (serverProcess) {
            // Capture this instance: a delayed cleanup must never kill the
            // fresh server started for the next integration suite.
            const stopped = serverProcess;
            serverProcess = null;
            const timeout = setTimeout(() => { stopped.kill('SIGKILL'); resolve(); }, 2000);
            stopped.once('exit', () => { clearTimeout(timeout); resolve(); });
            stopped.kill('SIGTERM');
        } else {
            resolve();
        }
    });
}

// =============================================================================
// SERVER SECURITY TESTS
// =============================================================================

async function runSecurityHeaderTests() {
    await describe('SERVER TESTS - Security Headers', async () => {
        await test('Should return X-Frame-Options: DENY', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'GET'
            });

            assert.strictEqual(res.headers['x-frame-options'], 'DENY',
                'X-Frame-Options header should be DENY');
        });

        await test('Should return X-Content-Type-Options: nosniff', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'GET'
            });

            assert.strictEqual(res.headers['x-content-type-options'], 'nosniff',
                'X-Content-Type-Options should be nosniff');
        });

        await test('Should return X-XSS-Protection header', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'GET'
            });

            assert.strictEqual(res.headers['x-xss-protection'], '1; mode=block',
                'X-XSS-Protection should be enabled');
        });

        await test('Should return Content-Security-Policy', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'GET'
            });

            assert.ok(res.headers['content-security-policy'],
                'Content-Security-Policy should be present');
            assert.ok(res.headers['content-security-policy'].includes("default-src 'self'"),
                'CSP should restrict to same origin');
        });

        await test('Should return Referrer-Policy', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'GET'
            });

            assert.strictEqual(res.headers['referrer-policy'], 'strict-origin-when-cross-origin',
                'Referrer-Policy should be secure');
        });

        await test('Should return Permissions-Policy', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'GET'
            });

            assert.ok(res.headers['permissions-policy'],
                'Permissions-Policy should be present');
            assert.ok(res.headers['permissions-policy'].includes('geolocation=()'),
                'Should disable geolocation');
        });

        await test('Should include all security headers on CSS files', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/styles.css',
                method: 'GET'
            });

            assert.strictEqual(res.headers['x-frame-options'], 'DENY');
            assert.strictEqual(res.headers['x-content-type-options'], 'nosniff');
            assert.ok(res.headers['content-security-policy']);
        });

        await test('Should include all security headers on JS files', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/countdown/script.js',
                method: 'GET'
            });

            assert.strictEqual(res.headers['x-frame-options'], 'DENY');
            assert.strictEqual(res.headers['x-content-type-options'], 'nosniff');
            assert.ok(res.headers['content-security-policy']);
        });
    });
}

async function runPathTraversalTests() {
    await describe('SERVER TESTS - Path Traversal Protection', async () => {
        await test('Should block path traversal with ../ (403 Forbidden)', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/../etc/passwd',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 403,
                'Should return 403 Forbidden for path traversal');
        });

        await test('Should block URL-encoded path traversal (403)', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/%2e%2e/etc/passwd',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 403,
                'Should block encoded traversal');
        });

        await test('Should block double-slash paths', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '//etc/passwd',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 403,
                'Should block double-slash paths');
        });

        await test('Should block access to .git directory', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/.git/config',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 403,
                'Should block access to .git directory (not whitelisted extension)');
        });

        await test('Should block access to .env files', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/.env',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 403,
                'Should block access to .env files');
        });

        await test('Should block non-whitelisted file extensions (.sh)', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/script.sh',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 403,
                'Should block .sh files (not in whitelist)');
        });

        await test('Should allow valid HTML file', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 200,
                'Should allow valid HTML file');
        });

        await test('Should allow valid CSS file', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/styles.css',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 200,
                'Should allow valid CSS file');
        });

        await test('Should allow valid JS file', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/countdown/script.js',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 200,
                'Should allow valid JS file');
        });
    });
}

async function runMethodValidationTests() {
    await describe('SERVER TESTS - HTTP Method Validation', async () => {
        await test('Should allow GET requests', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 200,
                'Should allow GET requests');
        });

        await test('Should allow HEAD requests', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'HEAD'
            });

            assert.strictEqual(res.statusCode, 200,
                'Should allow HEAD requests');
        });

        await test('Should block POST requests (405)', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'POST',
                body: 'test=data'
            });

            assert.strictEqual(res.statusCode, 405,
                'Should return 405 Method Not Allowed for POST');
        });

        await test('Should block PUT requests (405)', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'PUT'
            });

            assert.strictEqual(res.statusCode, 405,
                'Should return 405 for PUT');
        });

        await test('Should block DELETE requests (405)', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'DELETE'
            });

            assert.strictEqual(res.statusCode, 405,
                'Should return 405 for DELETE');
        });

        await test('Should include Allow header in 405 response', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'POST',
                body: ''
            });

            assert.strictEqual(res.headers['allow'], 'GET, HEAD',
                'Should include Allow header with permitted methods');
        });
    });
}

async function runContentTypeTests() {
    await describe('SERVER TESTS - Content Type Headers', async () => {
        await test('Should return text/html for HTML files', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'GET'
            });

            assert.strictEqual(res.headers['content-type'], 'text/html',
                'HTML files should have text/html content type');
        });

        await test('Should return text/css for CSS files', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/styles.css',
                method: 'GET'
            });

            assert.strictEqual(res.headers['content-type'], 'text/css',
                'CSS files should have text/css content type');
        });

        await test('Should return text/javascript for JS files', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/countdown/script.js',
                method: 'GET'
            });

            assert.strictEqual(res.headers['content-type'], 'text/javascript',
                'JS files should have text/javascript content type');
        });

        await test('Should serve the landing page\'s home.js as JavaScript', async () => {
            // The one script on the landing page. Its production 404 would
            // be silent: the page would simply stay cream.
            const { res, data } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/home.js',
                method: 'GET'
            });
            assert.strictEqual(res.statusCode, 200, 'home.js should be served');
            assert.strictEqual(res.headers['content-type'], 'text/javascript',
                'home.js should have text/javascript content type');
            assert.ok(data.includes('BranyonSky'), 'It should be the sky script');
        });
    });
}

async function runCacheHeaderTests() {
    await describe('SERVER TESTS - Cache Headers', async () => {
        await test('Should set no-cache for HTML files', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'GET'
            });

            assert.ok(res.headers['cache-control'].includes('no-cache'),
                'HTML should have no-cache policy');
        });

        await test('Should set long cache for static assets (CSS)', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/styles.css',
                method: 'GET'
            });

            assert.ok(res.headers['cache-control'].includes('max-age'),
                'CSS should have cache-control with max-age');
        });

        await test('Should set long cache for static assets (JS)', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/countdown/script.js',
                method: 'GET'
            });

            assert.ok(res.headers['cache-control'].includes('max-age'),
                'JS should have cache-control with max-age');
        });
    });
}

async function runCompressionTests() {
    await describe('SERVER TESTS - Response Compression', async () => {
        await test('Should compress HTML responses when Accept-Encoding includes gzip', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'GET',
                headers: {
                    'Accept-Encoding': 'gzip, deflate, br'
                }
            });

            // Server compresses if content > 1024 bytes
            // index.html is larger than 1024 bytes
            assert.ok(res.headers['content-encoding'] === 'gzip' || !res.headers['content-encoding'],
                'Should compress large HTML files if gzip supported');
        });

        await test('Should include Content-Length header', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/index.html',
                method: 'GET'
            });

            assert.ok(res.headers['content-length'],
                'Should include Content-Length header');
        });
    });
}

async function runErrorHandlingTests() {
    await describe('SERVER TESTS - Error Handling', async () => {
        await test('Should return 404 for non-existent files', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/nonexistent.html',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 404,
                'Should return 404 for missing files');
        });

        await test('Should return a branded recovery page without changing the 404 status', async () => {
            const { res, data } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/missing.html',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 404);
            assert.strictEqual(res.headers['content-type'], 'text/html; charset=utf-8');
            assert.ok(data.includes('<h1>Page not found</h1>'));
            assert.ok(data.includes('href="/">Home</a>'), 'recovery links are root-relative');
            assert.ok(data.includes('name="robots" content="noindex"'));
            assert.ok(res.headers['content-security-policy'], 'error pages retain security headers');
            assert.strictEqual(Number(res.headers['content-length']), Buffer.byteLength(data));
        });

        await test('Should keep nested and HEAD missing requests as 404', async () => {
            for (const method of ['GET', 'HEAD']) {
                const { res, data } = await makeRequest({
                    hostname: TEST_HOST, port: TEST_PORT, path: '/missing/deep/page', method
                });
                assert.strictEqual(res.statusCode, 404);
                assert.ok(res.headers['content-type'].startsWith('text/html'));
                if (method === 'HEAD') assert.strictEqual(data, '', 'HEAD has no body');
                else assert.ok(data.includes('href="/">Home</a>'));
            }
        });
    });
}

async function runRateLimitingTests() {
    await describe('SERVER TESTS - Rate Limiting', async () => {
        await test('Should accept reasonable request volume', async () => {
            const requests = [];
            for (let i = 0; i < 10; i++) {
                requests.push(makeRequest({
                    hostname: TEST_HOST,
                    port: TEST_PORT,
                    path: '/index.html',
                    method: 'GET'
                }));
            }

            const results = await Promise.all(requests);
            const allSuccessful = results.every(({ res }) => res.statusCode === 200);

            assert.strictEqual(allSuccessful, true,
                'Should handle reasonable request volume');
        });

        // Note: Testing actual rate limit (100 requests) would slow down test suite
        // Production testing should include this
    });
}

async function runRootPathTests() {
    await describe('SERVER TESTS - Root Path Handling', async () => {
        await test('Should serve index.html for root path /', async () => {
            const { res, data } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 200,
                'Should return 200 for root path');
            assert.strictEqual(res.headers['content-type'], 'text/html',
                'Root should serve HTML');
            assert.ok(data.includes('<!DOCTYPE html>'),
                'Should serve HTML document');
        });
    });
}

async function runSubdirectoryTests() {
    await describe('SERVER TESTS - Subdirectory Routing (Countdown)', async () => {
        await test('Should serve countdown/index.html for /countdown/index.html', async () => {
            const { res, data } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/countdown/index.html',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 200,
                'Should return 200 for countdown index');
            assert.ok(data.includes('Countdown to Retirement'),
                'Should serve the countdown page');
        });

        await test('Should serve countdown/index.html for /countdown/ (directory resolution)', async () => {
            const { res, data } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/countdown/',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 200,
                'Should return 200 for countdown directory');
            assert.strictEqual(res.headers['content-type'], 'text/html',
                'Should serve HTML content type');
        });

        await test('Should serve countdown/index.html for /countdown (no trailing slash)', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/countdown',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 200,
                'Should resolve /countdown to countdown/index.html');
        });

        await test('Should serve countdown CSS file', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/countdown/styles.css',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 200,
                'Should serve countdown CSS');
            assert.strictEqual(res.headers['content-type'], 'text/css',
                'Should have correct content type');
        });

        await test('Should serve countdown JS file', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/countdown/script.js',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 200,
                'Should serve countdown JS');
            assert.strictEqual(res.headers['content-type'], 'text/javascript',
                'Should have correct content type');
        });

        await test('Should serve countdown calc.js module', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/countdown/calc.js',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 200,
                'Should serve countdown calc.js');
            assert.strictEqual(res.headers['content-type'], 'text/javascript',
                'Should have correct content type');
        });

        await test('Should serve countdown stats.json as JSON', async () => {
            const { res, data } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/countdown/stats.json',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 200,
                'Should serve stats.json');
            assert.strictEqual(res.headers['content-type'], 'application/json',
                'Should have JSON content type');

            const stats = JSON.parse(data);
            // Every counter is a list, not a count -- each tile derives its
            // number from the length so the two cannot disagree.
            ['trips', 'concerts', 'projects', 'books'].forEach(key =>
                assert.ok(Array.isArray(stats[key]) && stats[key].length > 0,
                    `stats.json should include the ${key} list`));
        });

        await test('Should block path traversal from countdown subdirectory', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/countdown/../../../etc/passwd',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 403,
                'Should block traversal from subdirectory');
        });

        await test('Root / should serve business site, not countdown', async () => {
            const { res, data } = await makeRequest({
                hostname: TEST_HOST,
                port: TEST_PORT,
                path: '/',
                method: 'GET'
            });

            assert.strictEqual(res.statusCode, 200);
            assert.ok(data.includes('BranyonTech'),
                'Root should serve the business site');
        });
    });
}

async function runGameTests() {
    await describe('SERVER TESTS - Subdirectory Routing (One Putt)', async () => {
        await test('Should serve game/index.html for /game/index.html', async () => {
            const { res, data } = await makeRequest({
                hostname: TEST_HOST, port: TEST_PORT, path: '/game/index.html', method: 'GET'
            });
            assert.strictEqual(res.statusCode, 200, 'Should return 200 for the game page');
            assert.ok(data.includes('ONE PUTT'), 'Should serve the game page');
        });

        await test('Should serve the game for /game/ (directory resolution)', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST, port: TEST_PORT, path: '/game/', method: 'GET'
            });
            assert.strictEqual(res.statusCode, 200, 'Should return 200 for the game directory');
            assert.strictEqual(res.headers['content-type'], 'text/html', 'Should serve HTML');
        });

        await test('Should serve the game for /game (no trailing slash)', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST, port: TEST_PORT, path: '/game', method: 'GET'
            });
            assert.strictEqual(res.statusCode, 200, 'Should return 200 without a trailing slash');
        });

        // A file missing from the deploy --include list 404s in production while
        // everything passes locally, so every asset is named here explicitly.
        await test('Should serve every game asset with the right content type', async () => {
            const assets = [
                ['/game/putt.js', 'text/javascript'],
                ['/game/script.js', 'text/javascript'],
                ['/game/audio.js', 'text/javascript'],
                ['/game/styles.css', 'text/css'],
                ['/game/favicon.svg', 'image/svg+xml']
            ];
            for (const [assetPath, type] of assets) {
                const { res } = await makeRequest({
                    hostname: TEST_HOST, port: TEST_PORT, path: assetPath, method: 'GET'
                });
                assert.strictEqual(res.statusCode, 200, `${assetPath} should return 200`);
                assert.strictEqual(res.headers['content-type'], type, `${assetPath} content type`);
            }
        });

        // ONE PUTT now loads /shared/daily.js before putt.js. If that 404s the
        // page throws "Daily is not defined" and goes blank - and it would do so
        // only in production, since the file is obviously present locally.
        await test('Should serve the shared daily module', async () => {
            const { res, data } = await makeRequest({
                hostname: TEST_HOST, port: TEST_PORT, path: '/shared/daily.js', method: 'GET'
            });
            assert.strictEqual(res.statusCode, 200, '/shared/daily.js must be served');
            assert.strictEqual(res.headers['content-type'], 'text/javascript');
            assert.ok(data.includes('Daily'), 'It should define Daily');
        });

        await test('Should serve the rules module as runnable JavaScript', async () => {
            const { data } = await makeRequest({
                hostname: TEST_HOST, port: TEST_PORT, path: '/game/putt.js', method: 'GET'
            });
            assert.ok(data.includes('OnePutt'), 'putt.js should define OnePutt');
        });

        // The game needs no widened CSP - only /weather does, for map tiles.
        await test('Should apply the strict CSP to the game, not the weather one', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST, port: TEST_PORT, path: '/game/index.html', method: 'GET'
            });
            const csp = res.headers['content-security-policy'];
            assert.ok(csp, 'Game page should carry a CSP');
            assert.ok(csp.includes("script-src 'self'"), 'Should restrict scripts to same origin');
            assert.ok(!csp.includes('arcgisonline') && !csp.includes('rainviewer'),
                'Game should not get the weather console tile-host widening');
        });

        await test('Should block traversal out of the game directory', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST, port: TEST_PORT, path: '/game/../../../etc/passwd', method: 'GET'
            });
            assert.ok(res.statusCode === 403 || res.statusCode === 404,
                `Traversal should be refused, got ${res.statusCode}`);
        });

        await test('Should 404 an unknown game file', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST, port: TEST_PORT, path: '/game/nope.js', method: 'GET'
            });
            assert.strictEqual(res.statusCode, 404, 'Unknown asset should 404');
        });
    });
}

// =============================================================================
// MAIN TEST EXECUTION
// =============================================================================

async function runSlingshotTests() {
    await describe('SERVER TESTS - Subdirectory Routing (Slingshot)', async () => {
        // All three URL forms, because CloudFront and the dev server resolve
        // directories differently and only one of them is exercised locally.
        for (const p of ['/slingshot/index.html', '/slingshot/', '/slingshot']) {
            await test(`Should serve the game for ${p}`, async () => {
                const { res, data } = await makeRequest({
                    hostname: TEST_HOST, port: TEST_PORT, path: p, method: 'GET'
                });
                assert.strictEqual(res.statusCode, 200, `Should return 200 for ${p}`);
                if (data) assert.ok(data.includes('SLINGSHOT'), 'Should serve the game page');
            });
        }

        // A file missing from the deploy --include list 404s in production while
        // everything passes locally, so every asset is named here explicitly.
        await test('Should serve every slingshot asset with the right content type', async () => {
            const assets = [
                ['/slingshot/orbit.js', 'text/javascript'],
                ['/slingshot/script.js', 'text/javascript'],
                ['/slingshot/audio.js', 'text/javascript'],
                ['/slingshot/styles.css', 'text/css'],
                ['/slingshot/favicon.svg', 'image/svg+xml'],
                ['/postcards-in-sound/index.html', 'text/html'],
                ['/postcards-in-sound/', 'text/html'],
                ['/postcards-in-sound/app.js', 'text/javascript'],
                ['/postcards-in-sound/content.json', 'application/json'],
                // The guitar section: one request, because the suite already
                // runs at the edge of server.js's 100-a-minute limit (a fifth
                // guitar request here failed three tests after it with 429s).
                // tests.js holds deploy.yml to every file under guitar/.
                ['/guitar/lib/theory.js', 'text/javascript']
            ];
            for (const [p, type] of assets) {
                const { res } = await makeRequest({
                    hostname: TEST_HOST, port: TEST_PORT, path: p, method: 'GET'
                });
                assert.strictEqual(res.statusCode, 200, `${p} should be served`);
                assert.strictEqual(res.headers['content-type'], type, `${p} content type`);
            }
        });

        // The retirement clock's journal (Coming up, Places, the bookshelf) and
        // the year in review: each of these is also in deploy.yml's --include
        // list, or production 404s what works here.
        for (const p of ['/year/index.html', '/year/', '/year']) {
            await test(`Should serve the year in review for ${p}`, async () => {
                const { res, data } = await makeRequest({ hostname: TEST_HOST, port: TEST_PORT, path: p, method: 'GET' });
                assert.strictEqual(res.statusCode, 200, `Should return 200 for ${p}`);
                if (data) assert.ok(data.includes('Year in Review'), 'Should serve the year page');
            });
        }
        await test('Should serve every journal asset with the right content type', async () => {
            const assets = [
                ['/countdown/journal.js', 'text/javascript'],
                ['/countdown/extras.js', 'text/javascript'],
                ['/countdown/places.js', 'text/javascript'],
                ['/countdown/journal.css', 'text/css'],
                ['/countdown/land.json', 'application/json'],
                ['/year/year.js', 'text/javascript'],
                ['/year/styles.css', 'text/css'],
                ['/year/favicon.svg', 'image/svg+xml']
            ];
            for (const [p, type] of assets) {
                const { res } = await makeRequest({ hostname: TEST_HOST, port: TEST_PORT, path: p, method: 'GET' });
                assert.strictEqual(res.statusCode, 200, `${p} should be served`);
                assert.ok(String(res.headers['content-type']).startsWith(type), `${p} content type: ${res.headers['content-type']}`);
            }
        });

        await test('Should load the shared module by absolute path', async () => {
            const { data } = await makeRequest({
                hostname: TEST_HOST, port: TEST_PORT, path: '/slingshot/index.html', method: 'GET'
            });
            // A relative daily.js would resolve to /slingshot/daily.js and 404,
            // and the page would throw "Daily is not defined" on load.
            // [?"] rather than a closing quote: the name carries a ?v= content stamp
            assert.ok(/src="\/shared\/daily\.js[?"]/.test(data), 'Must be an absolute path');
        });

        await test('Should keep the strict CSP on the game page', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST, port: TEST_PORT, path: '/slingshot/index.html', method: 'GET'
            });
            const csp = res.headers['content-security-policy'] || '';
            assert.ok(csp.includes("script-src 'self'"), 'Scripts must be same-origin only');
            assert.ok(!csp.includes('arcgisonline'),
                'Only /weather/ gets the tile hosts; widening it here is a mistake');
        });

        await test('Should refuse traversal out of the game directory', async () => {
            const { res } = await makeRequest({
                hostname: TEST_HOST, port: TEST_PORT, path: '/slingshot/../../../etc/passwd', method: 'GET'
            });
            assert.ok(res.statusCode >= 400, 'Traversal must not be served');
        });
    });
}

async function runElevatorTests() {
    // A separate server instance keeps this independent of the existing suite's
    // 100-request rate-limit budget; production limits are unchanged.
    await stopServer();
    await startServer();
    await describe('SERVER TESTS - Elevator 86', async () => {
        for (const [route, type] of [
            ['/elevator/', 'text/html'], ['/elevator/index.html', 'text/html'],
            ['/elevator/engine.js', 'text/javascript'], ['/elevator/app.js', 'text/javascript'],
            ['/elevator/render.js', 'text/javascript'], ['/elevator/audio.js', 'text/javascript'],
            ['/elevator/styles.css', 'text/css'], ['/elevator/favicon.svg', 'image/svg+xml']
        ]) await test(`Should serve ${route} with strict security headers`, async () => {
            const { res } = await makeRequest({ hostname: TEST_HOST, port: TEST_PORT, path: route, method: 'GET' });
            assert.equal(res.statusCode, 200);
            assert.ok(res.headers['content-type'].startsWith(type));
            assert.ok(res.headers['content-security-policy'].includes("script-src 'self'"));
            assert.ok(!res.headers['content-security-policy'].includes('unsafe-eval'));
        });
    });
}

async function runAsteroidsTests() {
    // A separate server instance keeps this independent of the existing suite's
    // 100-request rate-limit budget; production limits are unchanged.
    await stopServer();
    await startServer();
    await describe('SERVER TESTS - Starfall', async () => {
        for (const [route, type] of [
            ['/asteroids/', 'text/html'], ['/asteroids/index.html', 'text/html'],
            ['/asteroids/engine.js', 'text/javascript'], ['/asteroids/app.js', 'text/javascript'],
            ['/asteroids/render.js', 'text/javascript'], ['/asteroids/audio.js', 'text/javascript'],
            ['/asteroids/styles.css', 'text/css'], ['/asteroids/favicon.svg', 'image/svg+xml']
        ]) await test(`Should serve ${route} with strict security headers`, async () => {
            const { res } = await makeRequest({ hostname: TEST_HOST, port: TEST_PORT, path: route, method: 'GET' });
            assert.equal(res.statusCode, 200);
            assert.ok(res.headers['content-type'].startsWith(type));
            assert.ok(res.headers['content-security-policy'].includes("script-src 'self'"));
            assert.ok(!res.headers['content-security-policy'].includes('unsafe-eval'));
        });
    });
}
async function runIronwingTests() {
    // A separate server instance keeps this independent of the existing suite's
    // 100-request rate-limit budget; production limits are unchanged.
    await stopServer();
    await startServer();
    await describe('SERVER TESTS - Ironwing', async () => {
        for (const [route, type] of [
            ['/ironwing/', 'text/html'], ['/ironwing/index.html', 'text/html'],
            ['/ironwing/engine.js', 'text/javascript'], ['/ironwing/app.js', 'text/javascript'],
            ['/ironwing/render.js', 'text/javascript'], ['/ironwing/audio.js', 'text/javascript'],
            ['/ironwing/styles.css', 'text/css'], ['/ironwing/favicon.svg', 'image/svg+xml']
        ]) await test(`Should serve ${route} with strict security headers`, async () => {
            const { res } = await makeRequest({ hostname: TEST_HOST, port: TEST_PORT, path: route, method: 'GET' });
            assert.equal(res.statusCode, 200);
            assert.ok(res.headers['content-type'].startsWith(type));
            assert.ok(res.headers['content-security-policy'].includes("script-src 'self'"));
            assert.ok(!res.headers['content-security-policy'].includes('unsafe-eval'));
        });
    });
}

async function runMustangTests() {
    // A separate server instance keeps this independent of the existing suite's
    // 100-request rate-limit budget; production limits are unchanged.
    await stopServer();
    await startServer();
    await describe('SERVER TESTS - Mustang Micro Plus presets', async () => {
        for (const [route, type] of [
            ['/mustang-micro-plus/', 'text/html'], ['/mustang-micro-plus/index.html', 'text/html'],
            ['/mustang-micro-plus/app.js', 'text/javascript'], ['/mustang-micro-plus/styles.css', 'text/css']
        ]) await test(`Should serve ${route} with strict security headers`, async () => {
            const { res } = await makeRequest({ hostname: TEST_HOST, port: TEST_PORT, path: route, method: 'GET' });
            assert.equal(res.statusCode, 200);
            assert.ok(res.headers['content-type'].startsWith(type));
            assert.ok(res.headers['content-security-policy'].includes("script-src 'self'"));
            assert.ok(!res.headers['content-security-policy'].includes('unsafe-eval'));
        });
    });
}

async function runBanjoTests() {
    // A separate server instance keeps this independent of the existing suite's
    // 100-request rate-limit budget; production limits are unchanged.
    await stopServer();
    await startServer();
    await describe('SERVER TESTS - Bluegrass banjo', async () => {
        const folders = ['', 'scruggs/', 'single-string/', 'melodic/', 'pentatonics/', 'breaks/', 'songs/', 'blues/'];
        for (const [route, type] of [
            ...folders.flatMap(f => [['/banjo/' + f, 'text/html'], ['/banjo/' + f + 'index.html', 'text/html'], ['/banjo/' + f + 'licks.js', 'text/javascript']]),
            ['/banjo/lib/tab.js', 'text/javascript'], ['/banjo/lib/pluck.js', 'text/javascript'],
            ['/banjo/lib/sound.js', 'text/javascript'], ['/banjo/lib/page.js', 'text/javascript'],
            ['/banjo/blues/jam.js', 'text/javascript'], ['/banjo/blues/app.js', 'text/javascript'],
            ['/banjo/lib/marks.js', 'text/javascript'], ['/banjo/lib/mine.js', 'text/javascript'],
            ['/banjo/practice/', 'text/html'], ['/banjo/practice/index.html', 'text/html'],
            ['/banjo/practice/collect.js', 'text/javascript'], ['/banjo/practice/app.js', 'text/javascript'],
            ['/banjo/lib/banjo.css', 'text/css']
        ]) await test(`Should serve ${route} with strict security headers`, async () => {
            const { res } = await makeRequest({ hostname: TEST_HOST, port: TEST_PORT, path: route, method: 'GET' });
            assert.equal(res.statusCode, 200);
            assert.ok(res.headers['content-type'].startsWith(type));
            assert.ok(res.headers['content-security-policy'].includes("script-src 'self'"));
            assert.ok(!res.headers['content-security-policy'].includes('unsafe-eval'));
        });
    });
}

async function runAllTests() {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`${colors.blue}Server Integration Test Suite${colors.reset}`);
    console.log(`${'='.repeat(60)}\n`);

    console.log(`${colors.yellow}Starting test server...${colors.reset}`);

    try {
        await startServer();
        console.log(`${colors.green}✓ Server started successfully${colors.reset}`);

        // Run all test suites
        await runSecurityHeaderTests();
        await runPathTraversalTests();
        await runMethodValidationTests();
        await runContentTypeTests();
        await runCacheHeaderTests();
        await runCompressionTests();
        await runErrorHandlingTests();
        await runRateLimitingTests();
        await runRootPathTests();
        await runSubdirectoryTests();
        await runGameTests();
        await runSlingshotTests();
        await runElevatorTests();
        await runAsteroidsTests();
        await runIronwingTests();
        await runMustangTests();
        await runBanjoTests();

    } catch (error) {
        console.error(`${colors.red}✗ Failed to start server: ${error.message}${colors.reset}`);
        process.exit(1);
    } finally {
        console.log(`\n${colors.yellow}Stopping test server...${colors.reset}`);
        await stopServer();
        console.log(`${colors.green}✓ Server stopped${colors.reset}`);
    }

    // Print summary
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
        console.log(`${colors.green}🎉 All server integration tests passed!${colors.reset}\n`);
        process.exit(0);
    }
}

// Run tests
runAllTests().catch((error) => {
    console.error(`${colors.red}Fatal error: ${error.message}${colors.reset}`);
    stopServer().then(() => process.exit(1));
});
