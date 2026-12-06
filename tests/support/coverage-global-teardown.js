const { CoverageReport } = require('monocart-coverage-reports');
const { options } = require('./e2e-coverage');

// Runs even when tests failed, so the report is preserved for debugging.
module.exports = async () => {
  await new CoverageReport(options).generate();
};
