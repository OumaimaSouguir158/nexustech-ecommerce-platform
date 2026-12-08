'use strict';
const config = require('./config');
const { connect } = require('./db/connect');
const { createApp } = require('./app');

(async () => {
  await connect(config.mongoUri);
  createApp().listen(config.port, () => {
    console.log(`NexusTech API listening on port ${config.port}`);
  });
})().catch((err) => {
  console.error('Startup failed:', err.message);
  process.exit(1);
}); 


