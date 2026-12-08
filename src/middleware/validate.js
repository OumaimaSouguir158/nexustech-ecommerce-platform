'use strict';
const ApiError = require('../utils/ApiError');

// Validates req.body against a Zod schema and replaces it with the parsed value
// (unknown keys are stripped, which prevents mass assignment).
function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(new ApiError(400, 'Validation failed', result.error.issues.map((i) => ({
        path: i.path.join('.'), message: i.message,
      }))));
    }
    req.body = result.data;
    next();
  };
}

module.exports = { validate }; 

