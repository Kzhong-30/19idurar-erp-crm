require('module-alias/register');
const mongoose = require('mongoose');
const { globSync } = require('glob');
const path = require('path');

// Make sure we are running node 7.6+
const [major, minor] = process.versions.node.split('.').map(parseFloat);
if (major < 20) {
  console.log('Please upgrade your node.js version at least 20 or greater. 👌\n ');
  process.exit();
}

// import environmental variables from our variables.env file
require('dotenv').config({ path: '.env' });
require('dotenv').config({ path: '.env.local' });

const MONGODB_URI = process.env.DATABASE || 'mongodb://localhost:27017/idurar-erp-crm';
console.log('DATABASE:', MONGODB_URI);

let isConnected = false;
let retryCount = 0;
const MAX_RETRIES = 5;
const RETRY_INTERVAL = 5000;

const connectWithRetry = async () => {
  if (isConnected) return;

  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    isConnected = true;
    console.log('MongoDB connected successfully');
    retryCount = 0;
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    retryCount++;

    if (retryCount < MAX_RETRIES) {
      console.log(
        `Retrying connection... (${retryCount}/${MAX_RETRIES}) in ${RETRY_INTERVAL / 1000}s`
      );
      setTimeout(connectWithRetry, RETRY_INTERVAL);
    } else {
      console.error('Max retries reached. Please check your MongoDB connection.');
      process.exit(1);
    }
  }
};

mongoose.connection.on('error', (error) => {
  console.error('MongoDB error:', error.message);
});

mongoose.connection.on('disconnected', () => {
  console.log('MongoDB disconnected');
  isConnected = false;
});

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

const modelsFiles = globSync('./src/models/**/*.js');

for (const filePath of modelsFiles) {
  require(path.resolve(filePath));
}

// Start our app!
const app = require('./app');
app.set('port', process.env.PORT || 8888);

const server = app.listen(app.get('port'), async () => {
  console.log(`Express running → On PORT : ${server.address().port}`);

  await connectWithRetry();

  const { initScheduler } = require('./services/schedulerService');
  initScheduler();
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Shutting down gracefully...');
  await mongoose.connection.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('Shutting down gracefully...');
  await mongoose.connection.close();
  process.exit(0);
});
