'use strict';

/**
 * ProcessHttpcheck Class
 *
 * Process HTTP health check class
 * Responsible for HTTP health checking of specified PM2 processes and restarting processes on failure
 */

// Dependencies
const rp = require('request-promise');
const pm2 = require('pm2');

/**
 * Process httpcheck class
 * Checks the web server health of specified PM2 processes and restarts processes when no response or error occurs
 */
class ProcessHttpcheck {

    /**
     * Constructor
     * @param {Pm2Env} pm2Env PM2 environment variables
     * @param {HttpcheckOptions} options Httpcheck configuration options
     */
    constructor(pm2Env, options) {
        /** @type {string} Process ID */
        this.pm_id = pm2Env.pm_id;

        /** @type {string} Process name */
        this.name = pm2Env.name;

        /** @type {boolean} Whether it is running */
        this.isRunning = false;

        /** @type {HttpcheckOptions} Httpcheck configuration */
        this.options = options;

        /** @type {NodeJS.Timeout|null} Timer ID */
        this.timeoutId = null;

        /** @type {number} Consecutive failure count */
        this.failsCountInRow = 0;

        // Validate configuration
        this.validateOptions();
    }

    /**
     * Validate httpcheck configuration
     */
    validateOptions() {
        if (!this.options.watchedUrl) {
            throw new Error(`Process ${this.name} - httpcheck URL cannot be empty`);
        }

        if (!this.options.watchedUrl.startsWith('http')) {
            throw new Error(`Process ${this.name} - httpcheck URL must start with http:// or https://`);
        }

        if (this.options.checkingInterval < 5) {
            console.warn(`Process ${this.name} - check interval too short, recommend at least 5 seconds`);
        }

        if (this.options.checkingTimeout < 1000) {
            console.warn(`Process ${this.name} - request timeout too short, recommend at least 1000 milliseconds`);
        }
    }

    /**
     * Start/restart web server health check
     */
    start() {
        if (this.isRunning) {
            console.trace(`Process ${this.name} - httpcheck already running, cannot start again`);
            return;
        }

        console.info(`Process ${this.name} - starting monitoring ${this.options.watchedUrl}`);
        console.debug(`Process ${this.name} - config: interval ${this.options.checkingInterval}s, failure threshold ${this.options.failsToRestart} times, timeout ${this.options.checkingTimeout}ms`);

        this.isRunning = true;
        this.failsCountInRow = 0;

        // Start health check loop
        this.healthCheckingLoop();
    }

    /**
     * Stop web server health check
     */
    stop() {
        if (!this.isRunning) {
            console.trace(`Process ${this.name} - httpcheck not running, cannot stop`);
            return;
        }

        console.info(`Process ${this.name} - stopping httpcheck`);

        this.isRunning = false;

        // Clear timer
        if (this.timeoutId) {
            console.trace(`Process ${this.name} - clearing scheduled check`);
            clearTimeout(this.timeoutId);
            this.timeoutId = null;
        }
    }

    /**
     * Get process details
     * @return {Promise<ProcessDescription>} Process details
     */
    getProcessDetails() {
        console.trace(`Process ${this.name} - getting process details`);

        return new Promise((resolve, reject) => {
            pm2.describe(this.pm_id, (err, processDescription) => {
                if (err) {
                    return reject(new Error(`Failed to get process details: ${err.message || err}`));
                }

                if (processDescription.length !== 1) {
                    return reject(new Error(`Unexpected number of process descriptions: expected 1, got ${processDescription.length}`));
                }

                resolve(processDescription[0]);
            });
        });
    }

    /**
     * Health check loop - core monitoring logic
     */
    healthCheckingLoop() {
        // Check if should continue running
        if (!this.isRunning) {
            return;
        }

        // Get process runtime to calculate next check time
        this.getProcessDetails()
            .then((processDescription) => {
                if (!this.isRunning) {
                    return;
                }

                // Calculate process runtime and minimum uptime
                const now = new Date().getTime();
                const processUptime = now - processDescription.pm2_env.created_at;
                const minUptime = processDescription.pm2_env.min_uptime || 1000;

                // Calculate delay time for next check execution
                const executeHttpcheckAfter = Math.max(
                    minUptime - processUptime,
                    this.options.checkingInterval * 1000,
                    1000,
                );

                console.trace(`Process ${this.name} - next check in ${(executeHttpcheckAfter / 1000).toFixed(0)} seconds`);

                // Set scheduled check
                this.timeoutId = setTimeout(() => {
                    this.timeoutId = null;

                    if (!this.isRunning) {
                        return;
                    }

                    this.performHealthCheck();
                }, executeHttpcheckAfter);

            })
            .catch((err) => {
                console.error(`Process ${this.name} - failed to get process details: ${err.message || err}`);
                console.error(`Process ${this.name} - this may indicate the process does not exist or PM2 connection issues`);

                // If getting process details fails, retry after 5 seconds
                if (!this.timeoutId && this.isRunning) {
                    setTimeout(() => {
                        if (this.isRunning) {
                            this.healthCheckingLoop();
                        }
                    }, 5000);
                }
            });
    }

    /**
     * Perform HTTP health check
     */
    performHealthCheck() {
        console.trace(`Process ${this.name} - performing health check, timeout ${this.options.checkingTimeout}ms`);

        // Prepare HTTP request headers
        const headers = {
            'User-Agent': 'PM2-HTTP-Check/2.0.0',
            'Accept': 'application/json, text/plain, */*',
            'Cache-Control': 'no-cache',
        };

        // Add basic authentication
        if (this.options.watchedUrlAuth) {
            headers['Authorization'] = 'Basic ' + Buffer.from(this.options.watchedUrlAuth).toString('base64');
        }

        // Send HTTP request
        rp({
            uri: this.options.watchedUrl,
            method: 'GET',
            timeout: this.options.checkingTimeout,
            headers: headers,
            resolveWithFullResponse: true,
            simple: false, // Don't automatically reject non-2xx status codes
        })
            .then((response) => {
                // Check response status code
                if (response.statusCode >= 200 && response.statusCode < 300) {
                    // Successful response
                    this.failsCountInRow = 0;
                    console.debug(`Process ${this.name} - health check successful (status code: ${response.statusCode})`);
                } else {
                    // Non-2xx status codes are considered failures
                    this.handleHealthCheckFailure(`HTTP status code: ${response.statusCode}`);
                }
            })
            .catch((err) => {
                // Request exception
                if (!this.isRunning) {
                    return;
                }

                let errorMsg = 'Unknown error';
                if (err.code === 'ETIMEDOUT' || err.code === 'ESOCKETTIMEDOUT') {
                    errorMsg = 'Request timeout';
                } else if (err.code === 'ECONNREFUSED') {
                    errorMsg = 'Connection refused';
                } else if (err.code === 'ENOTFOUND') {
                    errorMsg = 'DNS resolution failed';
                } else {
                    errorMsg = err.message || err.code || err;
                }

                this.handleHealthCheckFailure(errorMsg);
            })
            .finally(() => {
                // Continue next round of checks
                this.healthCheckingLoop();
            });
    }

    /**
     * Handle health check failure
     * @param {string} reason Failure reason
     */
    handleHealthCheckFailure(reason) {
        this.failsCountInRow++;

        console.info(`Process ${this.name} - health check failed ${this.failsCountInRow}/${this.options.failsToRestart} (${reason})`);

        // Check if restart threshold is reached
        if (this.failsCountInRow >= this.options.failsToRestart) {
            this.restartProcess();
        }
    }

    /**
     * Restart process
     */
    restartProcess() {
        const message = `Process ${this.name} - health check failed ${this.failsCountInRow} consecutive times, restarting`;
        console.info(message);
        console.error(message); // Also output to error log

        return new Promise((resolve, reject) => {
            pm2.restart(this.pm_id, (err) => {
                if (err) {
                    const errorMsg = `Process ${this.name} - restart failed: ${err.message || err}`;
                    console.error(errorMsg);
                    reject(new Error(errorMsg));
                    return;
                }

                console.info(`Process ${this.name} - restart command sent`);
                this.failsCountInRow = 0;
                resolve();
            });
        });
    }

    /**
     * Get httpcheck status information
     * @return {Object} Status information
     */
    getStatus() {
        return {
            processId: this.pm_id,
            processName: this.name,
            isRunning: this.isRunning,
            watchedUrl: this.options.watchedUrl,
            failsCountInRow: this.failsCountInRow,
            checkingInterval: this.options.checkingInterval,
            failsToRestart: this.options.failsToRestart,
            checkingTimeout: this.options.checkingTimeout,
        };
    }
}

module.exports = ProcessHttpcheck;

/**
 * @typedef {object} ProcessDescription PM2 process description
 * @property {string} name Process name
 * @property {number} pm_id Process ID
 * @property {Object} monit Monitoring information
 * @property {number} monit.memory Memory usage
 * @property {number} monit.cpu CPU usage
 * @property {Pm2Env} pm2_env PM2 environment information
 */

/**
 * @typedef {object} Pm2Env PM2 environment information
 * @property {number} pm_id Process ID
 * @property {string} name Process name
 * @property {string} exec_mode Execution mode 'fork_mode'|'cluster_mode'
 * @property {number} max_restarts Maximum restart count
 * @property {number} min_uptime Minimum uptime
 * @property {number} created_at Creation timestamp
 * @property {string} status Process status "online"|"stopping"|"stopped"|"launching"|"errored"|"one-launch-status"
 * @property {number} restart_time Restart count
 * @property {number} unstable_restarts Unstable restart count
 * @property {Object} axm_options AXM options
 * @property {boolean} axm_options.isModule Whether it is a module
 */

/**
 * @typedef {object} HttpcheckOptions Httpcheck configuration options
 * @property {string} watchedUrl Monitored URL
 * @property {string|undefined} watchedUrlAuth HTTP basic authentication information
 * @property {number} checkingInterval Check interval (seconds)
 * @property {number} failsToRestart Failure restart threshold
 * @property {number} checkingTimeout HTTP request timeout (milliseconds)
 */
