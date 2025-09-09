const path = require('path');

module.exports = {
  entry: {
    'service-worker': './src/service-worker-entry.js'
  },
  output: {
    path: path.resolve(__dirname, 'x-to-notion-extension/dist'),
    filename: '[name].bundle.js',
  },
  target: 'webworker',
  optimization: {
    minimize: false
  },
  mode: 'production'
};