const { CoverageReport } = require('monocart-coverage-reports');
const { options } = require('./e2e-coverage');

// Start every coverage run from an empty cache so stale data from earlier runs never leaks into the report.
module.exports = async () => {
  await new CoverageReport(options).cleanCache();
};
