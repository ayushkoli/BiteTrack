/* eslint-disable @typescript-eslint/no-require-imports */

// Dynamic Expo config: merge app.json.
const appJson = require('./app.json');

module.exports = {
  expo: {
    ...appJson.expo,
  },
};
