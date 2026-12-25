// Shared jest.mock factories for the Finance screen specs.
exports.sqlite = () => {
  const db = new (process.getBuiltinModule("node:sqlite").DatabaseSync)(":memory:");
  const tx = {
    getFirstAsync: async (sql, ...args) => db.prepare(sql).get(...args),
    runAsync: async (sql, ...args) => db.prepare(sql).run(...args),
  };
  return {
    __db: db,
    openDatabaseAsync: async () => ({
      execAsync: async (sql) => db.exec(sql),
      getAllAsync: async (sql) => db.prepare(sql).all(),
      withExclusiveTransactionAsync: async (fn) => {
        db.exec("BEGIN");
        try {
          await fn(tx);
          db.exec("COMMIT");
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
      },
    }),
  };
};
exports.kv = () => ({
  __esModule: true,
  default: { getItemAsync: async () => null, setItemAsync: async () => {} },
});
exports.notifications = () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  getPresentedNotificationsAsync: jest.fn(async () => []),
  dismissNotificationAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: "date", DAILY: "daily" },
  AndroidImportance: { HIGH: 4 },
});
exports.router = () => ({
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    setParams: jest.fn(),
    canGoBack: () => true,
  },
  useLocalSearchParams: jest.fn(() => ({})),
  usePreventRemove: jest.fn(() => () => {}),
});
exports.crypto = () => ({ randomUUID: () => require("node:crypto").randomUUID() });
