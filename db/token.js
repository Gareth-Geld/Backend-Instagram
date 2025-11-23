const mongoose = require('mongoose');
const { encrypt, decrypt } = require('./encryption');

const tokenSchema = new mongoose.Schema({
  instagramId: String,
  pageId: String,
  pageName: String,
  accessToken: String,
  createdAt: { type: Date, default: Date.now },
});

tokenSchema.methods.setToken = function (plainToken) {
  this.accessToken = encrypt(plainToken);
};

tokenSchema.methods.getToken = function () {
  return decrypt(this.accessToken);
};

module.exports = mongoose.model('Token', tokenSchema);
