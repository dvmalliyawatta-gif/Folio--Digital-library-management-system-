const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

/** Starts a temporary database. Transactions need a replica set. */
const startTestDb = async () => {
  const replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  // Driver 7.9+ loads "os" with import(), which Jest cannot run, so pass it in.
  await mongoose.connect(replicaSet.getUri(), { runtimeAdapters: { os: require("os") } });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

  return {
    clear: () => Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({}))),
    stop: async () => {
      await mongoose.disconnect();
      await replicaSet.stop();
    },
  };
};

module.exports = { startTestDb };