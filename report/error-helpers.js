function failWithContext(stepName, reason) {
  throw new Error(`❌ [${stepName}] ${reason}`);
}

function handleStepError(stepName, error) {
  if (error instanceof Error && error.message.startsWith('❌')) {
    throw error;
  }
  const message = error instanceof Error ? error.message : String(error);
  failWithContext(stepName, `request failed: ${message}`);
}

module.exports = {
  failWithContext,
  handleStepError,
};
