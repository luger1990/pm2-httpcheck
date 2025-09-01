'use strict';

/**
 * PM2-HTTP-Check Module
 *
 * HTTP健康检查和自动重启模块
 * 基于 pm2-httpcheck 项目进行增强
 */

// Dependencies
const pmx = require('pmx');
const pm2 = require('pm2');
const ProcessHttpcheck = require('./class-process-httpcheck');

// 模块配置
const moduleConfig = pmx.initModule((err, conf) => {
    if (err) {
        console.error('PMX module initialization failed:', err.message || err);
        return;
    }
});

// 扩展console方法
console.debug = function(msg) { console.org.log(msg); };
console.trace = function(msg) { console.org.log(msg); };

// 初始化console输出格式化
require('console-stamp')(console, {
    extend: {
        debug: 5,
        trace: 6,
    },
    include: ['trace', 'debug', 'log', 'info', 'warm', 'error'],
    level: moduleConfig.debug,
});

console.trace('PM2-HTTP-Check module starting...');

// 连接到本地PM2
pm2.connect((err) => {
    if (err) {
        console.error('PM2 connection failed:', err.message || err);
        return;
    }

    console.trace('PM2-HTTP-Check connected to PM2');

    // Add httpcheck for existing processes
    addHttpcheckForExistingProcesses();
});

/**
 * Create and start httpcheck for all existing PM2 processes
 */
function addHttpcheckForExistingProcesses() {
    console.trace('Getting process list...');

    pm2.list((err, apps) => {
        if (err) {
            console.error(`Failed to get PM2 process list: ${err.message || err}`);
            pm2.disconnect();
            return;
        }

        apps.forEach((processDescription) => {
            // Ignore PM2 modules
            if (processDescription.pm2_env.axm_options.isModule) {
                console.trace(`Process ${processDescription.name} - is PM2 module, ignoring`);
                return;
            }

            // Only start httpcheck for online processes
            if (processDescription.pm2_env.status === 'online') {
                startOrRestartHttpcheck(processDescription);
            } else {
                console.trace(`Process ${processDescription.name} - not online, no httpcheck yet`);
            }
        });
    });
}

// Start PM2 event listening
pm2.launchBus((err, bus) => {
    if (err) {
        console.error('Failed to launch PM2 event bus:', err.message || err);
        return;
    }

    // Listen for PM2 process events
    bus.on('process:event', (data) => {
        // Ignore PM2 modules
        if (data.process.axm_options.isModule) {
            return;
        }

        console.debug(`Process ${data.process.name} - event: ${data.event}, status: ${data.process.status || 'unknown'}`);

        switch (data.event) {
            case 'start':
            case 'online':
                handleProcessStart(data.process);
                break;

            case 'stop':
            case 'exit':
                handleProcessStop(data.process);
                break;

            case 'restart':
                handleProcessRestart(data.process);
                break;

            default:
                // Ignore other events: restart overlimit, delete, etc.
                break;
        }
    });
});

/**
 * Handle process start/online events
 */
function handleProcessStart(process) {
    if (process.status === 'online') {
        startOrRestartHttpcheck(process);
    } else if (process.status === 'launching') {
        // Process is launching, wait for it to become online
        console.debug(`Process ${process.name} - is launching, will check status in 2 seconds`);
        setTimeout(() => {
            checkProcessStatusAndStartHttpcheck(process.pm_id, process.name);
        }, 2000);
    } else {
        console.debug(`WARNING: Process ${process.name} has unexpected status when starting: ${process.status}`);
    }
}

/**
 * Handle process stop/exit events
 */
function handleProcessStop(process) {
    console.info(`Process ${process.name} - received stop event, removing httpcheck`);
    removeHttpcheck(process);
}

/**
 * Handle process restart events
 */
function handleProcessRestart(process) {
    console.debug(`Process ${process.name} - received restart event, will check status in 3 seconds`);
    setTimeout(() => {
        checkProcessStatusAndStartHttpcheck(process.pm_id, process.name);
    }, 3000);
}

/**
 * Check process status and start httpcheck
 */
function checkProcessStatusAndStartHttpcheck(pm_id, processName) {
    pm2.list((err, apps) => {
        if (err) {
            console.error(`Failed to check process status: ${err.message || err}`);
            return;
        }

        const targetProcess = apps.find((app) => app.pm_id === pm_id);
        if (targetProcess && targetProcess.pm2_env.status === 'online') {
            console.info(`Process ${processName} - now online, starting httpcheck`);
            startOrRestartHttpcheck(targetProcess.pm2_env);
        } else {
            console.debug(`Process ${processName} - status: ${targetProcess ? targetProcess.pm2_env.status : 'not found'}`);
        }
    });
}

/**
 * Map to store all httpcheck instances
 * Key: pm_id, Value: ProcessHttpcheck实例
 */
const httpchecks = new Map();

/**
 * Start or restart process httpcheck
 */
function startOrRestartHttpcheck(pm2Env) {
    const watchedUrl = moduleConfig[`url-${pm2Env.name}`];

    if (!watchedUrl) {
        console.trace(`Process ${pm2Env.name} - no httpcheck configuration`);
        return;
    }

    // Remove existing httpcheck first
    removeHttpcheck(pm2Env);

    // Create new httpcheck instance
    const httpcheck = new ProcessHttpcheck(pm2Env, {
        watchedUrl: watchedUrl,
        watchedUrlAuth: moduleConfig[`urlauth-${pm2Env.name}`],
        checkingInterval: parseInt(moduleConfig.checking_interval, 10) || 10,
        failsToRestart: parseInt(moduleConfig.fails_to_restart, 10) || 3,
        checkingTimeout: parseInt(moduleConfig.checking_timeout, 10) || 5000,
    });

    // Store and start httpcheck
    httpchecks.set(pm2Env.pm_id, httpcheck);
    httpcheck.start();
}

/**
 * Remove process httpcheck
 */
function removeHttpcheck(pm2Env) {
    const httpcheck = httpchecks.get(pm2Env.pm_id);
    if (httpcheck) {
        console.info(`Process ${pm2Env.name} - removing httpcheck, status: ${pm2Env.status || 'unknown'}`);
        httpchecks.delete(pm2Env.pm_id);
        httpcheck.stop();
    } else {
        console.trace(`Process ${pm2Env.name} - no httpcheck exists for removal`);
    }
}

// Graceful exit handling
process.on('SIGINT', () => {
    console.info('PM2-HTTP-Check module exiting...');
    httpchecks.forEach((httpcheck) => {
        httpcheck.stop();
    });
    httpchecks.clear();
    pm2.disconnect();
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.info('PM2-HTTP-Check module received termination signal');
    httpchecks.forEach((httpcheck) => {
        httpcheck.stop();
    });
    httpchecks.clear();
    pm2.disconnect();
    process.exit(0);
});
