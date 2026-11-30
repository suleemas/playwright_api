// Steps every async process_s3_file flow shares: queue the job, then wait
// for get_s3_job_status to report a final result.
const { test } = require('@playwright/test');
const apiClient = require('./api-client');
const { expectHttpStatus } = require('./assertions');

// process_s3_file only QUEUES the job, so get_s3_job_status is polled until
// the job reaches a terminal status. Every attempt (the first one included)
// waits JOB_POLL_INTERVAL_MS first, so there are always 3s between
// process_s3_file and the first check and between two checks.
// Jobs on DEV finished within ~5s (largest file: 56 rows / 33 groups in
// ~2s); 30 attempts leave room for a slower queue on UAT
// (Fuji, 2026-11-26: 3s apart, at most 30 attempts -> up to ~90s).
const TERMINAL_JOB_STATUSES = ['SUCCESS', 'FAIL'];
const JOB_POLL_INTERVAL_MS = 3000;
const JOB_POLL_MAX_ATTEMPTS = 30; // ~90s

function processBody(functionName, data) {
  return { function: functionName, data };
}

async function waitForJobToFinish(request, sellerId, jobCode, label) {
  let last;
  for (let attempt = 1; attempt <= JOB_POLL_MAX_ATTEMPTS; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => setTimeout(resolve, JOB_POLL_INTERVAL_MS));
    // eslint-disable-next-line no-await-in-loop
    last = await apiClient.getS3JobStatus(request, sellerId, jobCode);
    const status = last.responseBody && last.responseBody.data && last.responseBody.data.status;
    if (TERMINAL_JOB_STATUSES.includes(status)) {
      console.log(`[${label}] job ${jobCode}: ${status} (attempt ${attempt}/${JOB_POLL_MAX_ATTEMPTS})`);
      return last;
    }
    console.log(`[${label}] job ${jobCode}: still ${status || '(no status)'} (attempt ${attempt}/${JOB_POLL_MAX_ATTEMPTS})`);
  }
  throw new Error(
    `[${label}] job ${jobCode} never reached ${TERMINAL_JOB_STATUSES.join('/')} after `
      + `${JOB_POLL_MAX_ATTEMPTS} attempts (~${(JOB_POLL_MAX_ATTEMPTS * JOB_POLL_INTERVAL_MS) / 1000}s). `
      + `Last response: ${JSON.stringify(last && last.responseBody)}`,
  );
}

// Queue a job (HTTP 200 expected), run the function-specific checks on the
// "accepted" response, and return its job_code.
async function queueJob(request, { sellerId, body, label, expectQueued }) {
  return test.step(`process_s3_file (${body.data.filename})`, async () => {
    const { response, responseBody } = await apiClient.processS3File(request, sellerId, body);
    expectHttpStatus(response, responseBody, 200, `${label} process_s3_file`);
    expectQueued(responseBody, `${label} process_s3_file`);
    return responseBody.data.job_code;
  });
}

// Wait for the job inside its own report step and return the final response.
async function finishJob(request, { sellerId, jobCode, label }) {
  return test.step(`get_s3_job_status (${jobCode})`, () => waitForJobToFinish(request, sellerId, jobCode, label));
}

module.exports = {
  processBody,
  waitForJobToFinish,
  queueJob,
  finishJob,
};
